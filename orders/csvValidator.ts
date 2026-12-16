import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./csvParser.ts";
import {
  DEFAULT_REFERENCE_DATE,
  isDelayedShipment,
  SHIPMENT_AGE_APPROXIMATION_NOTE,
} from "./delayDetector.ts";
import { ORDER_HEADERS, ORIGINAL_ORDERS, ORIGINAL_TICKETS, TICKET_HEADERS } from "./generateData.ts";
import {
  VALID_ORDER_STATUSES,
  VALID_TICKET_STATUSES,
  type CsvValidationError,
  type OrderRecord,
  type OrderStatus,
  type PartCDataValidationReport,
  type SupportTicket,
} from "./types.ts";

export const DEFAULT_DATA_DIR = path.resolve(process.cwd(), "data");

/**
 * Validates Part C CSV files (orders.csv and tickets.csv):
 * - Exact required CSV headers
 * - Unique order_id and ticket_id (plus unique non-empty AWB)
 * - Non-empty required fields and valid positive numeric totals
 * - Allowed statuses only (packed/shipped/delivered/returned and open/closed)
 * - All 4 original orders & 2 original tickets preserved
 * - Minimum expected row count (~1,000+ orders when validating full dataset)
 */
export function validatePartCCsvDirectory(
  dataDir: string = DEFAULT_DATA_DIR,
  options?: { referenceDate?: string; minOrderRows?: number }
): PartCDataValidationReport {
  const referenceDate = options?.referenceDate ?? DEFAULT_REFERENCE_DATE;
  const minOrderRows = options?.minOrderRows ?? 1000;
  const errors: CsvValidationError[] = [];

  const statusCounts: Record<OrderStatus, number> = {
    packed: 0,
    shipped: 0,
    delivered: 0,
    returned: 0,
  };

  const ordersPath = path.join(dataDir, "orders.csv");
  const ticketsPath = path.join(dataDir, "tickets.csv");

  const validOrders: OrderRecord[] = [];
  const validTickets: SupportTicket[] = [];
  const orderIds = new Set<string>();
  const awbSet = new Set<string>();
  const ordersByPhone = new Map<string, number>();

  // --- Validate orders.csv ---
  if (!fs.existsSync(ordersPath)) {
    errors.push({
      file: "orders.csv",
      code: "MISSING_FILE",
      message: "Missing data/orders.csv.",
    });
  } else {
    const lines = fs
      .readFileSync(ordersPath, "utf-8")
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);

    if (lines.length === 0) {
      errors.push({
        file: "orders.csv",
        code: "INVALID_HEADERS",
        message: "orders.csv is empty.",
      });
    } else {
      const headers = parseCsvLine(lines[0]);
      const expectedHeaders = [...ORDER_HEADERS];
      if (
        headers.length !== expectedHeaders.length ||
        expectedHeaders.some((h, idx) => headers[idx] !== h)
      ) {
        errors.push({
          file: "orders.csv",
          row: 1,
          code: "INVALID_HEADERS",
          message: `Expected headers [${expectedHeaders.join(", ")}], got [${headers.join(", ")}].`,
        });
      }

      const dataLines = lines.slice(1);
      if (dataLines.length < minOrderRows) {
        errors.push({
          file: "orders.csv",
          code: "LOW_ROW_COUNT",
          message: `Expected at least ${minOrderRows} order rows, found ${dataLines.length}.`,
        });
      }

      dataLines.forEach((line, idx) => {
        const rowNum = idx + 2;
        const cols = parseCsvLine(line);
        const [
          order_id = "",
          customer_phone = "",
          customer_name = "",
          created_at = "",
          status = "",
          courier = "",
          awb = "",
          pincode = "",
          items = "",
          totalStr = "",
        ] = cols;

        let rowValid = true;

        // Required non-empty fields
        const requiredPairs: [string, string][] = [
          ["order_id", order_id],
          ["customer_phone", customer_phone],
          ["customer_name", customer_name],
          ["created_at", created_at],
          ["status", status],
          ["pincode", pincode],
          ["items", items],
          ["total", totalStr],
        ];
        for (const [field, val] of requiredPairs) {
          if (!val || val.trim().length === 0) {
            errors.push({
              file: "orders.csv",
              row: rowNum,
              code: "MISSING_REQUIRED_FIELD",
              message: `Row ${rowNum}: required field "${field}" is empty.`,
            });
            rowValid = false;
          }
        }

        // Unique order_id
        if (order_id) {
          if (orderIds.has(order_id)) {
            errors.push({
              file: "orders.csv",
              row: rowNum,
              code: "DUPLICATE_ID",
              message: `Row ${rowNum}: duplicate order_id "${order_id}".`,
            });
            rowValid = false;
          } else {
            orderIds.add(order_id);
          }
        }

        // Valid status
        if (status && !(VALID_ORDER_STATUSES as readonly string[]).includes(status)) {
          errors.push({
            file: "orders.csv",
            row: rowNum,
            code: "INVALID_STATUS",
            message: `Row ${rowNum}: invalid status "${status}".`,
          });
          rowValid = false;
        }

        // Non-packed orders require courier & unique AWB
        if (status && status !== "packed") {
          if (!courier || !awb) {
            errors.push({
              file: "orders.csv",
              row: rowNum,
              code: "MISSING_REQUIRED_FIELD",
              message: `Row ${rowNum}: status "${status}" requires courier and awb.`,
            });
            rowValid = false;
          } else if (awbSet.has(awb)) {
            errors.push({
              file: "orders.csv",
              row: rowNum,
              code: "DUPLICATE_ID",
              message: `Row ${rowNum}: duplicate awb "${awb}".`,
            });
            rowValid = false;
          } else {
            awbSet.add(awb);
          }
        }

        // Positive numeric total
        const total = Number(totalStr);
        if (!Number.isFinite(total) || total <= 0) {
          errors.push({
            file: "orders.csv",
            row: rowNum,
            code: "INVALID_TOTAL",
            message: `Row ${rowNum}: invalid total "${totalStr}".`,
          });
          rowValid = false;
        }

        if (rowValid) {
          const typedStatus = status as OrderStatus;
          statusCounts[typedStatus]++;
          ordersByPhone.set(customer_phone, (ordersByPhone.get(customer_phone) ?? 0) + 1);
          validOrders.push({
            order_id,
            customer_phone,
            customer_name,
            created_at,
            status: typedStatus,
            courier,
            awb,
            pincode,
            items,
            total,
          });
        }
      });

      // Verify all 4 original orders are preserved
      const byId = new Map(validOrders.map((o) => [o.order_id, o]));
      for (const orig of ORIGINAL_ORDERS) {
        const found = byId.get(orig.order_id);
        if (
          !found ||
          found.customer_phone !== orig.customer_phone ||
          found.status !== orig.status ||
          found.total !== orig.total
        ) {
          errors.push({
            file: "orders.csv",
            code: "MISSING_ORIGINAL_RECORD",
            message: `Original order record ${orig.order_id} (${orig.customer_name}) is missing or altered.`,
          });
        }
      }
    }
  }

  // --- Validate tickets.csv ---
  const ticketIds = new Set<string>();
  const openTicketsByPhone = new Map<string, number>();

  if (!fs.existsSync(ticketsPath)) {
    errors.push({
      file: "tickets.csv",
      code: "MISSING_FILE",
      message: "Missing data/tickets.csv.",
    });
  } else {
    const lines = fs
      .readFileSync(ticketsPath, "utf-8")
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0);

    if (lines.length === 0) {
      errors.push({
        file: "tickets.csv",
        code: "INVALID_HEADERS",
        message: "tickets.csv is empty.",
      });
    } else {
      const headers = parseCsvLine(lines[0]);
      const expectedHeaders = [...TICKET_HEADERS];
      if (
        headers.length !== expectedHeaders.length ||
        expectedHeaders.some((h, idx) => headers[idx] !== h)
      ) {
        errors.push({
          file: "tickets.csv",
          row: 1,
          code: "INVALID_HEADERS",
          message: `Expected headers [${expectedHeaders.join(", ")}], got [${headers.join(", ")}].`,
        });
      }

      lines.slice(1).forEach((line, idx) => {
        const rowNum = idx + 2;
        const cols = parseCsvLine(line);
        const [
          ticket_id = "",
          customer_phone = "",
          created_at = "",
          channel = "",
          message = "",
          status = "",
        ] = cols;

        let rowValid = true;
        for (const [field, val] of [
          ["ticket_id", ticket_id],
          ["customer_phone", customer_phone],
          ["created_at", created_at],
          ["channel", channel],
          ["message", message],
          ["status", status],
        ] as const) {
          if (!val || val.trim().length === 0) {
            errors.push({
              file: "tickets.csv",
              row: rowNum,
              code: "MISSING_REQUIRED_FIELD",
              message: `Row ${rowNum}: required field "${field}" is empty.`,
            });
            rowValid = false;
          }
        }

        if (ticket_id) {
          if (ticketIds.has(ticket_id)) {
            errors.push({
              file: "tickets.csv",
              row: rowNum,
              code: "DUPLICATE_ID",
              message: `Row ${rowNum}: duplicate ticket_id "${ticket_id}".`,
            });
            rowValid = false;
          } else {
            ticketIds.add(ticket_id);
          }
        }

        if (status && !(VALID_TICKET_STATUSES as readonly string[]).includes(status)) {
          errors.push({
            file: "tickets.csv",
            row: rowNum,
            code: "INVALID_STATUS",
            message: `Row ${rowNum}: invalid ticket status "${status}".`,
          });
          rowValid = false;
        }

        if (rowValid) {
          const typedStatus = status as "open" | "closed";
          if (typedStatus === "open") {
            openTicketsByPhone.set(customer_phone, (openTicketsByPhone.get(customer_phone) ?? 0) + 1);
          }
          validTickets.push({
            ticket_id,
            customer_phone,
            created_at,
            channel,
            message,
            status: typedStatus,
          });
        }
      });

      const byTicketId = new Map(validTickets.map((t) => [t.ticket_id, t]));
      for (const orig of ORIGINAL_TICKETS) {
        const found = byTicketId.get(orig.ticket_id);
        if (!found || found.customer_phone !== orig.customer_phone || found.channel !== orig.channel) {
          errors.push({
            file: "tickets.csv",
            code: "MISSING_ORIGINAL_RECORD",
            message: `Original ticket record ${orig.ticket_id} is missing or altered.`,
          });
        }
      }
    }
  }

  const customersWithMultipleOrders = Array.from(ordersByPhone.values()).filter((c) => c > 1).length;
  const customersWithMultipleOpenTickets = Array.from(openTicketsByPhone.values()).filter(
    (c) => c > 1
  ).length;
  const delayedShippedOrderCount = validOrders.filter((o) =>
    isDelayedShipment(o, referenceDate)
  ).length;
  const openTicketCount = validTickets.filter((t) => t.status === "open").length;

  return {
    valid: errors.length === 0,
    referenceDate,
    orderCount: validOrders.length,
    ticketCount: validTickets.length,
    openTicketCount,
    statusCounts,
    uniqueCustomerCount: ordersByPhone.size,
    customersWithMultipleOrders,
    customersWithMultipleOpenTickets,
    delayedShippedOrderCount,
    shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
    errors,
  };
}
