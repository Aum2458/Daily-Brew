import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { readCsvFile } from "./csvParser.ts";
import {
  DEFAULT_REFERENCE_DATE,
  getOrderAgeDays,
  isDelayedShipment,
  SHIPMENT_AGE_APPROXIMATION_NOTE,
} from "./delayDetector.ts";
import { buildSuggestedReply } from "./replyTemplates.ts";
import type {
  EnrichedOpenTicket,
  EnrichedOrder,
  OrderRecord,
  OrderSearchResponse,
  OrderStatus,
  SearchMode,
  SqliteIndexDiagnostics,
  SupportTicket,
  TicketDraftRecord,
  TicketStatus,
} from "./types.ts";

export const DEFAULT_SQLITE_DB_PATH = path.resolve(process.cwd(), "data", "dailybrew.sqlite");
export const DEFAULT_CSV_DATA_DIR = path.resolve(process.cwd(), "data");

interface RawOrderRow {
  order_id: string;
  customer_phone: string;
  customer_name: string;
  created_at: string;
  status: OrderStatus;
  courier: string;
  awb: string;
  pincode: string;
  items: string;
  total: number;
}

interface RawTicketRow {
  ticket_id: string;
  customer_phone: string;
  created_at: string;
  channel: string;
  message: string;
  status: TicketStatus;
}

interface RawDraftRow {
  ticket_id: string;
  draft_text: string;
  updated_at: string;
}

/**
 * Normalizes a customer phone input (strips spaces, hyphens, and leading +91/91 country code
 * when a 10-digit Indian mobile number is provided).
 */
export function normalizePhoneQuery(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits;
}

/**
 * Auto-detects whether a query looks like an Order ID, AWB, or Customer Phone number.
 */
export function detectSearchMode(query: string): Exclude<SearchMode, "auto"> {
  const trimmed = query.trim();
  if (/^DB\d+$/i.test(trimmed)) {
    return "order_id";
  }
  if (/^[A-Za-z]{2}\d+$/i.test(trimmed)) {
    return "awb";
  }
  const digits = normalizePhoneQuery(trimmed);
  if (digits.length >= 10 && /^\+?[\d\s-]+$/.test(trimmed)) {
    return "phone";
  }
  if (/^[A-Za-z]{2,}/.test(trimmed)) {
    return "awb";
  }
  return "phone";
}

function enrichOrder(
  row: RawOrderRow,
  referenceDate: string,
  matchedOrderId: string | null = null
): EnrichedOrder {
  const ageDays = getOrderAgeDays(row.created_at, referenceDate);
  const delayed = isDelayedShipment(row, referenceDate);
  return {
    order_id: row.order_id,
    customer_phone: row.customer_phone,
    customer_name: row.customer_name,
    created_at: row.created_at,
    status: row.status,
    courier: row.courier,
    awb: row.awb,
    pincode: row.pincode,
    items: row.items,
    total: Number(row.total),
    ageDays,
    isDelayedShipment: delayed,
    isMatchedOrder: matchedOrderId !== null && row.order_id === matchedOrderId,
  };
}

/**
 * SQLite-backed Order & Support Ticket store using Node.js native `node:sqlite` (DatabaseSync).
 *
 * - Keeps the original CSV files untouched as source-of-truth demonstration data.
 * - Uses parameterized SQL statements everywhere (no string interpolation).
 * - Creates B-tree indexes for customer_phone (+ created_at DESC), order_id (PRIMARY KEY), and awb.
 * - Persists employee-edited reply drafts in `ticket_reply_drafts` without pretending replies are sent.
 */
export class PartCOrderStore {
  private readonly db: DatabaseSync;
  private readonly dbPath: string;
  private readonly csvDataDir: string;
  private lastOrdersMtimeMs = 0;
  private lastTicketsMtimeMs = 0;

  constructor(options?: { dbPath?: string; csvDataDir?: string }) {
    this.dbPath = options?.dbPath ?? DEFAULT_SQLITE_DB_PATH;
    this.csvDataDir = options?.csvDataDir ?? DEFAULT_CSV_DATA_DIR;

    if (this.dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(this.dbPath);
    this.initializeSchema();
    this.syncFromCsvIfNeeded(true);
  }

  private initializeSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS orders (
        order_id TEXT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('packed', 'shipped', 'delivered', 'returned')),
        courier TEXT NOT NULL DEFAULT '',
        awb TEXT NOT NULL DEFAULT '',
        pincode TEXT NOT NULL,
        items TEXT NOT NULL,
        total REAL NOT NULL
      );

      -- Composite B-tree index: instant phone lookup + pre-sorted newest-first without extra sort step
      CREATE INDEX IF NOT EXISTS idx_orders_customer_phone_created
        ON orders(customer_phone, created_at DESC, order_id DESC);

      -- B-tree index on AWB for O(log N) tracking number lookup
      CREATE INDEX IF NOT EXISTS idx_orders_awb
        ON orders(awb);

      -- B-tree index on status + created_at for fast delayed-shipment scans
      CREATE INDEX IF NOT EXISTS idx_orders_status_created
        ON orders(status, created_at);

      CREATE TABLE IF NOT EXISTS tickets (
        ticket_id TEXT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        created_at TEXT NOT NULL,
        channel TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('open', 'closed'))
      );

      CREATE INDEX IF NOT EXISTS idx_tickets_status_created
        ON tickets(status, created_at DESC, ticket_id DESC);

      CREATE INDEX IF NOT EXISTS idx_tickets_customer_phone_status
        ON tickets(customer_phone, status);

      -- Persists employee-edited reply drafts ONLY (never marks messages as sent)
      CREATE TABLE IF NOT EXISTS ticket_reply_drafts (
        ticket_id TEXT PRIMARY KEY,
        draft_text TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id) ON DELETE CASCADE
      );
    `);
  }

  /**
   * Syncs orders.csv and tickets.csv into SQLite whenever the CSV files change
   * or when the database tables are empty. Preserves saved reply drafts.
   */
  public syncFromCsvIfNeeded(force = false): void {
    const ordersPath = path.join(this.csvDataDir, "orders.csv");
    const ticketsPath = path.join(this.csvDataDir, "tickets.csv");

    if (!fs.existsSync(ordersPath) || !fs.existsSync(ticketsPath)) {
      return;
    }

    const ordersStat = fs.statSync(ordersPath);
    const ticketsStat = fs.statSync(ticketsPath);

    const existingOrderCount = (
      this.db.prepare("SELECT COUNT(*) AS count FROM orders").get() as { count: number }
    ).count;
    const existingTicketCount = (
      this.db.prepare("SELECT COUNT(*) AS count FROM tickets").get() as { count: number }
    ).count;

    const csvChanged =
      ordersStat.mtimeMs !== this.lastOrdersMtimeMs ||
      ticketsStat.mtimeMs !== this.lastTicketsMtimeMs;

    if (!force && !csvChanged && existingOrderCount > 0 && existingTicketCount > 0) {
      return;
    }

    const csvOrders = readCsvFile<Record<string, string>>(ordersPath);
    const csvTickets = readCsvFile<Record<string, string>>(ticketsPath);

    const insertOrder = this.db.prepare(`
      INSERT OR REPLACE INTO orders (
        order_id, customer_phone, customer_name, created_at,
        status, courier, awb, pincode, items, total
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertTicket = this.db.prepare(`
      INSERT OR REPLACE INTO tickets (
        ticket_id, customer_phone, created_at, channel, message, status
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    // Save existing drafts in memory before refreshing ticket rows so drafts survive CSV resync
    const existingDrafts = this.db
      .prepare("SELECT ticket_id, draft_text, updated_at FROM ticket_reply_drafts")
      .all() as unknown as RawDraftRow[];

    const restoreDraft = this.db.prepare(`
      INSERT OR REPLACE INTO ticket_reply_drafts (ticket_id, draft_text, updated_at)
      VALUES (?, ?, ?)
    `);

    this.db.exec("BEGIN TRANSACTION");
    try {
      this.db.exec("DELETE FROM orders");
      for (const row of csvOrders) {
        insertOrder.run(
          row.order_id,
          row.customer_phone,
          row.customer_name,
          row.created_at,
          row.status,
          row.courier ?? "",
          row.awb ?? "",
          row.pincode,
          row.items,
          Number(row.total)
        );
      }

      this.db.exec("DELETE FROM tickets");
      const validTicketIds = new Set<string>();
      for (const row of csvTickets) {
        validTicketIds.add(row.ticket_id);
        insertTicket.run(
          row.ticket_id,
          row.customer_phone,
          row.created_at,
          row.channel,
          row.message,
          row.status
        );
      }

      for (const draft of existingDrafts) {
        if (validTicketIds.has(draft.ticket_id)) {
          restoreDraft.run(draft.ticket_id, draft.draft_text, draft.updated_at);
        }
      }

      this.db.exec("COMMIT");
      this.lastOrdersMtimeMs = ordersStat.mtimeMs;
      this.lastTicketsMtimeMs = ticketsStat.mtimeMs;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  /**
   * Searches by customer phone, order ID, or AWB using indexed, parameterized SQLite queries.
   * Returns ALL orders belonging to the matched customer, sorted newest first.
   */
  public searchOrders(
    rawQuery: string,
    mode: SearchMode = "auto",
    referenceDate: string = DEFAULT_REFERENCE_DATE
  ): OrderSearchResponse {
    this.syncFromCsvIfNeeded();

    const query = rawQuery.trim();
    const detectedMode: Exclude<SearchMode, "auto"> =
      mode === "auto" ? detectSearchMode(query) : mode;

    if (!query) {
      return {
        query,
        requestedMode: mode,
        detectedMode,
        referenceDate,
        found: false,
        matchedOrderId: null,
        customer: null,
        orders: [],
        openTickets: [],
        shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
      };
    }

    let customerPhone: string | null = null;
    let matchedOrderId: string | null = null;

    if (detectedMode === "order_id") {
      const normalizedOrderId = query.toUpperCase();
      const row = this.db
        .prepare("SELECT order_id, customer_phone FROM orders WHERE order_id = ?")
        .get(normalizedOrderId) as { order_id: string; customer_phone: string } | undefined;

      if (row) {
        customerPhone = row.customer_phone;
        matchedOrderId = row.order_id;
      }
    } else if (detectedMode === "awb") {
      const normalizedAwb = query.toUpperCase();
      const row = this.db
        .prepare("SELECT order_id, customer_phone FROM orders WHERE awb = ?")
        .get(normalizedAwb) as { order_id: string; customer_phone: string } | undefined;

      if (row) {
        customerPhone = row.customer_phone;
        matchedOrderId = row.order_id;
      }
    } else {
      const normalizedPhone = normalizePhoneQuery(query);
      if (normalizedPhone.length > 0) {
        const exists = this.db
          .prepare("SELECT customer_phone FROM orders WHERE customer_phone = ? LIMIT 1")
          .get(normalizedPhone) as { customer_phone: string } | undefined;

        if (exists) {
          customerPhone = exists.customer_phone;
        }
      }
    }

    // Fallback in auto mode: if initial heuristic didn't match, try the other two indexed columns
    if (!customerPhone && mode === "auto") {
      const upper = query.toUpperCase();
      if (detectedMode !== "order_id") {
        const byOrder = this.db
          .prepare("SELECT order_id, customer_phone FROM orders WHERE order_id = ?")
          .get(upper) as { order_id: string; customer_phone: string } | undefined;
        if (byOrder) {
          customerPhone = byOrder.customer_phone;
          matchedOrderId = byOrder.order_id;
        }
      }
      if (!customerPhone && detectedMode !== "awb") {
        const byAwb = this.db
          .prepare("SELECT order_id, customer_phone FROM orders WHERE awb = ?")
          .get(upper) as { order_id: string; customer_phone: string } | undefined;
        if (byAwb) {
          customerPhone = byAwb.customer_phone;
          matchedOrderId = byAwb.order_id;
        }
      }
      if (!customerPhone && detectedMode !== "phone") {
        const phoneDigits = normalizePhoneQuery(query);
        if (phoneDigits.length > 0) {
          const byPhone = this.db
            .prepare("SELECT customer_phone FROM orders WHERE customer_phone = ? LIMIT 1")
            .get(phoneDigits) as { customer_phone: string } | undefined;
          if (byPhone) {
            customerPhone = byPhone.customer_phone;
          }
        }
      }
    }

    if (!customerPhone) {
      return {
        query,
        requestedMode: mode,
        detectedMode,
        referenceDate,
        found: false,
        matchedOrderId: null,
        customer: null,
        orders: [],
        openTickets: [],
        shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
      };
    }

    const orderRows = this.db
      .prepare(
        `SELECT order_id, customer_phone, customer_name, created_at, status,
                courier, awb, pincode, items, total
         FROM orders
         WHERE customer_phone = ?
         ORDER BY created_at DESC, order_id DESC`
      )
      .all(customerPhone) as unknown as RawOrderRow[];

    const openTickets = this.db
      .prepare(
        `SELECT ticket_id, customer_phone, created_at, channel, message, status
         FROM tickets
         WHERE customer_phone = ? AND status = 'open'
         ORDER BY created_at DESC, ticket_id DESC`
      )
      .all(customerPhone) as unknown as RawTicketRow[];

    const enrichedOrders = orderRows.map((row) =>
      enrichOrder(row, referenceDate, matchedOrderId)
    );
    const delayedOrderCount = enrichedOrders.filter((o) => o.isDelayedShipment).length;

    return {
      query,
      requestedMode: mode,
      detectedMode,
      referenceDate,
      found: true,
      matchedOrderId,
      customer: {
        customer_phone: customerPhone,
        customer_name: enrichedOrders[0]?.customer_name ?? "Unknown Customer",
        totalOrders: enrichedOrders.length,
        openTicketCount: openTickets.length,
        hasMultipleOpenTickets: openTickets.length > 1,
        delayedOrderCount,
      },
      orders: enrichedOrders,
      openTickets,
      shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
    };
  }

  /**
   * Returns all open support tickets, enriched with:
   * - customer's latest order (created_at DESC) and its current status
   * - suggested reply based on latest order status (packed / shipped / delivered / returned)
   * - saved draft text if edited by an employee (draft_only — never marked sent)
   * - flags for delayed shipments (>7 days, status='shipped') and multiple open tickets (>1)
   */
  public getOpenTickets(
    referenceDate: string = DEFAULT_REFERENCE_DATE
  ): EnrichedOpenTicket[] {
    this.syncFromCsvIfNeeded();

    const openTickets = this.db
      .prepare(
        `SELECT ticket_id, customer_phone, created_at, channel, message, status
         FROM tickets
         WHERE status = 'open'
         ORDER BY created_at DESC, ticket_id DESC`
      )
      .all() as unknown as RawTicketRow[];

    // Count open tickets per customer via indexed group query
    const openCountRows = this.db
      .prepare(
        `SELECT customer_phone, COUNT(*) AS open_count
         FROM tickets
         WHERE status = 'open'
         GROUP BY customer_phone`
      )
      .all() as unknown as { customer_phone: string; open_count: number }[];
    const openCountByPhone = new Map(
      openCountRows.map((r) => [r.customer_phone, Number(r.open_count)])
    );

    // Load saved drafts
    const draftRows = this.db
      .prepare("SELECT ticket_id, draft_text, updated_at FROM ticket_reply_drafts")
      .all() as unknown as RawDraftRow[];
    const draftByTicketId = new Map<string, TicketDraftRecord>(
      draftRows.map((d) => [
        d.ticket_id,
        {
          ticket_id: d.ticket_id,
          draft_text: d.draft_text,
          updated_at: d.updated_at,
          deliveryState: "draft_only",
        },
      ])
    );

    const customerOrdersStmt = this.db.prepare(
      `SELECT order_id, customer_phone, customer_name, created_at, status,
              courier, awb, pincode, items, total
       FROM orders
       WHERE customer_phone = ?
       ORDER BY created_at DESC, order_id DESC`
    );

    // Cache customer orders per phone during this request
    const ordersCache = new Map<string, EnrichedOrder[]>();

    return openTickets.map((ticket) => {
      let customerOrders = ordersCache.get(ticket.customer_phone);
      if (!customerOrders) {
        const rawOrders = customerOrdersStmt.all(ticket.customer_phone) as unknown as RawOrderRow[];
        customerOrders = rawOrders.map((o) => enrichOrder(o, referenceDate));
        ordersCache.set(ticket.customer_phone, customerOrders);
      }

      const latestOrder = customerOrders[0] ?? null;
      const openTicketCountForCustomer = openCountByPhone.get(ticket.customer_phone) ?? 1;
      const hasMultipleOpenTickets = openTicketCountForCustomer > 1;
      const hasDelayedLatestOrder = latestOrder ? latestOrder.isDelayedShipment : false;
      const hasAnyDelayedOrder = customerOrders.some((o) => o.isDelayedShipment);
      const suggestedReply = buildSuggestedReply(ticket, latestOrder);
      const savedDraft = draftByTicketId.get(ticket.ticket_id) ?? null;

      return {
        ...ticket,
        customerName: latestOrder?.customer_name ?? "Unknown Customer",
        openTicketCountForCustomer,
        hasMultipleOpenTickets,
        latestOrder,
        hasDelayedLatestOrder,
        hasAnyDelayedOrder,
        totalOrdersForCustomer: customerOrders.length,
        suggestedReply,
        savedDraft,
        activeReplyText: savedDraft ? savedDraft.draft_text : suggestedReply,
        deliveryState: "draft_only",
      };
    });
  }

  /**
   * Saves an employee-edited reply draft for a valid ticket ID.
   * Explicitly does NOT send the reply or close the ticket.
   */
  public saveTicketReplyDraft(ticketId: string, draftText: string): TicketDraftRecord {
    this.syncFromCsvIfNeeded();

    const trimmedId = ticketId.trim();
    const ticketExists = this.db
      .prepare("SELECT ticket_id FROM tickets WHERE ticket_id = ?")
      .get(trimmedId) as { ticket_id: string } | undefined;

    if (!ticketExists) {
      throw new Error(`Ticket "${trimmedId}" not found.`);
    }

    const cleanedText = draftText.trim();
    if (!cleanedText) {
      throw new Error("Reply draft cannot be empty.");
    }
    if (cleanedText.length > 2000) {
      throw new Error("Reply draft must be 2,000 characters or fewer.");
    }

    const updatedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO ticket_reply_drafts (ticket_id, draft_text, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(ticket_id) DO UPDATE SET
           draft_text = excluded.draft_text,
           updated_at = excluded.updated_at`
      )
      .run(trimmedId, cleanedText, updatedAt);

    return {
      ticket_id: trimmedId,
      draft_text: cleanedText,
      updated_at: updatedAt,
      deliveryState: "draft_only",
    };
  }

  /**
   * Deletes a saved draft so the ticket reverts to its generated suggested reply.
   */
  public clearTicketReplyDraft(ticketId: string): boolean {
    const trimmedId = ticketId.trim();
    const result = this.db
      .prepare("DELETE FROM ticket_reply_drafts WHERE ticket_id = ?")
      .run(trimmedId);
    return Number(result.changes) > 0;
  }

  /**
   * Returns all delayed shipped orders (>7 days relative to referenceDate).
   * Supports optional substring filtering (order ID, customer name, phone, courier, AWB)
   * and an optional row cap (`limit`). By default returns every delayed shipment.
   */
  public getDelayedShippedOrders(
    referenceDate: string = DEFAULT_REFERENCE_DATE,
    options?: number | { limit?: number; query?: string }
  ): EnrichedOrder[] {
    this.syncFromCsvIfNeeded();

    const limit =
      typeof options === "number"
        ? options
        : typeof options?.limit === "number" && options.limit > 0
          ? options.limit
          : undefined;
    const filterTerm =
      typeof options === "object" && typeof options.query === "string"
        ? options.query.trim().toLowerCase()
        : "";

    const shippedRows = this.db
      .prepare(
        `SELECT order_id, customer_phone, customer_name, created_at, status,
                courier, awb, pincode, items, total
         FROM orders
         WHERE status = 'shipped'
         ORDER BY created_at ASC, order_id ASC`
      )
      .all() as unknown as RawOrderRow[];

    const delayed: EnrichedOrder[] = [];
    for (const row of shippedRows) {
      const enriched = enrichOrder(row, referenceDate);
      if (!enriched.isDelayedShipment) continue;

      if (filterTerm) {
        const haystack =
          `${enriched.order_id} ${enriched.customer_name} ${enriched.customer_phone} ${enriched.courier} ${enriched.awb}`.toLowerCase();
        if (!haystack.includes(filterTerm)) continue;
      }

      delayed.push(enriched);
      if (limit !== undefined && delayed.length >= limit) break;
    }
    return delayed;
  }

  /**
   * Returns active SQLite indexes and EXPLAIN QUERY PLAN outputs proving that
   * phone, order_id, and AWB searches use B-tree indexes instead of full table scans.
   */
  public getIndexDiagnostics(): SqliteIndexDiagnostics {
    this.syncFromCsvIfNeeded();

    const versionRow = this.db
      .prepare("SELECT sqlite_version() AS version")
      .get() as { version?: string };

    const orderCount = (
      this.db.prepare("SELECT COUNT(*) AS count FROM orders").get() as { count: number }
    ).count;
    const ticketCount = (
      this.db.prepare("SELECT COUNT(*) AS count FROM tickets").get() as { count: number }
    ).count;
    const openTicketCount = (
      this.db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE status = 'open'").get() as {
        count: number;
      }
    ).count;

    const indexRows = this.db
      .prepare(
        `SELECT name, tbl_name, sql
         FROM sqlite_master
         WHERE type = 'index' AND tbl_name IN ('orders', 'tickets')
         ORDER BY tbl_name, name`
      )
      .all() as unknown as { name: string; tbl_name: string; sql: string | null }[];

    const explain = (sql: string, param: string): string[] => {
      const rows = this.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(param) as unknown as {
        detail: string;
      }[];
      return rows.map((r) => r.detail);
    };

    return {
      engine: `node:sqlite (SQLite ${versionRow?.version ?? "built-in"})`,
      dbPath: this.dbPath,
      orderCount,
      ticketCount,
      openTicketCount,
      indexes: indexRows.map((r) => ({
        name: r.name,
        table: r.tbl_name,
        sql: r.sql ?? "PRIMARY KEY autoindex",
      })),
      queryPlans: {
        phoneLookup: explain(
          "SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC, order_id DESC",
          "9876500011"
        ),
        orderIdLookup: explain("SELECT * FROM orders WHERE order_id = ?", "DB10231"),
        awbLookup: explain("SELECT * FROM orders WHERE awb = ?", "DL883201"),
      },
    };
  }

  public close(): void {
    this.db.close();
  }
}

let sharedStore: PartCOrderStore | null = null;

export function getSharedOrderStore(): PartCOrderStore {
  if (!sharedStore) {
    sharedStore = new PartCOrderStore();
  }
  return sharedStore;
}
