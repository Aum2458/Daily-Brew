import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validatePartCCsvDirectory } from "../orders/csvValidator.ts";
import {
  DEFAULT_REFERENCE_DATE,
  isDelayedShipment,
  SHIPMENT_AGE_APPROXIMATION_NOTE,
} from "../orders/delayDetector.ts";
import {
  DEFAULT_RANDOM_SEED,
  generatePartCDataset,
  ORDER_HEADERS,
  ORIGINAL_ORDERS,
  ORIGINAL_TICKETS,
  TICKET_HEADERS,
} from "../orders/generateData.ts";

function withTempDataDir(
  ordersCsv: string,
  ticketsCsv: string,
  fn: (dir: string) => void
): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "daily-brew-partc-test-"));
  try {
    fs.writeFileSync(path.join(dir, "orders.csv"), ordersCsv, "utf-8");
    fs.writeFileSync(path.join(dir, "tickets.csv"), ticketsCsv, "utf-8");
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("Generator is 100% reproducible with a fixed random seed", () => {
  const runA = generatePartCDataset({
    seed: DEFAULT_RANDOM_SEED,
    extraOrders: 50,
    extraTickets: 10,
    referenceDate: DEFAULT_REFERENCE_DATE,
  });
  const runB = generatePartCDataset({
    seed: DEFAULT_RANDOM_SEED,
    extraOrders: 50,
    extraTickets: 10,
    referenceDate: DEFAULT_REFERENCE_DATE,
  });

  assert.equal(runA.ordersCsv, runB.ordersCsv, "Same seed must produce identical orders.csv");
  assert.equal(runA.ticketsCsv, runB.ticketsCsv, "Same seed must produce identical tickets.csv");
});

test("Real /data/orders.csv and /data/tickets.csv pass full validation (~1,004 orders, 30 tickets)", () => {
  const report = validatePartCCsvDirectory(undefined, {
    referenceDate: DEFAULT_REFERENCE_DATE,
    minOrderRows: 1000,
  });

  assert.equal(report.valid, true, `Unexpected CSV validation errors: ${JSON.stringify(report.errors)}`);
  assert.equal(report.errors.length, 0);
  assert.equal(report.orderCount, 1004);
  assert.equal(report.ticketCount, 30);

  // All 4 statuses must be present
  assert.ok(report.statusCounts.packed > 50, "Expected realistic packed orders");
  assert.ok(report.statusCounts.shipped > 50, "Expected realistic shipped orders");
  assert.ok(report.statusCounts.delivered > 100, "Expected realistic delivered orders");
  assert.ok(report.statusCounts.returned > 20, "Expected realistic returned orders");

  // Required test cohorts
  assert.ok(report.customersWithMultipleOrders >= 50, "Expected many customers with multiple orders");
  assert.ok(
    report.customersWithMultipleOpenTickets >= 3,
    "Expected multiple customers with >1 open ticket"
  );
  assert.ok(
    report.delayedShippedOrderCount >= 20,
    "Expected old shipped orders (>7 days) for delay detection"
  );
});

test("Delay detector uses configurable referenceDate and documents created_at approximation", () => {
  const ashaOrder = ORIGINAL_ORDERS[0]; // DB10231 created 2026-11-20T10:12:00, shipped
  const meeraOrder = ORIGINAL_ORDERS[3]; // DB10234 created 2026-11-18T18:22:00, returned

  // 6 days later -> NOT delayed
  assert.equal(isDelayedShipment(ashaOrder, "2026-11-26T10:12:00"), false);
  // Exactly 7 days later -> NOT delayed (> 7 days required)
  assert.equal(isDelayedShipment(ashaOrder, "2026-11-27T10:12:00"), false);
  // 8 days later -> DELAYED
  assert.equal(isDelayedShipment(ashaOrder, "2026-11-28T12:00:00"), true);

  // Returned order > 7 days old -> NOT flagged as delayed shipment
  assert.equal(isDelayedShipment(meeraOrder, "2026-11-28T12:00:00"), false);

  assert.ok(SHIPMENT_AGE_APPROXIMATION_NOTE.includes("created_at"));
  assert.ok(SHIPMENT_AGE_APPROXIMATION_NOTE.includes("shipped_at"));
});

test("CSV validator catches invalid headers, duplicate IDs, bad status, missing fields, and missing starter rows", () => {
  const badOrdersCsv = [
    "wrong_header,customer_phone,customer_name,created_at,status,courier,awb,pincode,items,total",
    'DB10231,9876500011,Asha R,2026-11-20T10:12:00,shipped,Delhivery,DL883201,560034,"Cold Brew 6-pack x1",540',
    'DB10231,9876500011,,2026-11-20T10:12:00,lost_in_space,Delhivery,DL883201,560034,"Cold Brew 6-pack x1",-10',
  ].join("\n");

  const badTicketsCsv = [
    TICKET_HEADERS.join(","),
    'T501,9876500011,2026-11-26T11:00:00,whatsapp,"where is my order??",open',
    'T501,9876500011,2026-11-26T11:00:00,whatsapp,"duplicate ticket",pending',
  ].join("\n");

  withTempDataDir(badOrdersCsv, badTicketsCsv, (dir) => {
    const report = validatePartCCsvDirectory(dir, { minOrderRows: 10 });
    assert.equal(report.valid, false);

    const codes = new Set(report.errors.map((e) => e.code));
    assert.ok(codes.has("INVALID_HEADERS"), "Should flag invalid CSV headers");
    assert.ok(codes.has("LOW_ROW_COUNT"), "Should flag low row count");
    assert.ok(codes.has("DUPLICATE_ID"), "Should flag duplicate order_id / ticket_id");
    assert.ok(codes.has("MISSING_REQUIRED_FIELD"), "Should flag empty required fields");
    assert.ok(codes.has("INVALID_STATUS"), "Should flag invalid order/ticket status");
    assert.ok(codes.has("INVALID_TOTAL"), "Should flag non-positive total");
    assert.ok(codes.has("MISSING_ORIGINAL_RECORD"), "Should flag missing original starter records");
  });

  // Confirm starter arrays preserve exact PDF counts and header schema
  assert.equal(ORDER_HEADERS.length, 10);
  assert.equal(ORIGINAL_ORDERS.length, 4);
  assert.equal(ORIGINAL_TICKETS.length, 2);
});
