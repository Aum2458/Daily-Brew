import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DEFAULT_REFERENCE_DATE } from "../orders/delayDetector.ts";
import { PartCOrderStore } from "../orders/orderStore.ts";
import { buildSuggestedReply } from "../orders/replyTemplates.ts";
import type { EnrichedOrder } from "../orders/types.ts";

function createTestStore(): { store: PartCOrderStore; cleanup: () => void } {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dailybrew-partc-store-"));
  const dbPath = path.join(tmpDir, "test.sqlite");
  const store = new PartCOrderStore({
    dbPath,
    csvDataDir: path.resolve(process.cwd(), "data"),
  });
  return {
    store,
    cleanup: () => {
      store.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test("SQLite store loads actual CSV data and proves B-tree index usage via EXPLAIN QUERY PLAN", () => {
  const { store, cleanup } = createTestStore();
  try {
    const diag = store.getIndexDiagnostics();
    assert.equal(diag.orderCount, 1004, "Should load all 1,004 orders from data/orders.csv");
    assert.equal(diag.ticketCount, 30, "Should load all 30 tickets from data/tickets.csv");
    assert.ok(diag.openTicketCount > 0, "Should have open support tickets");

    const indexNames = new Set(diag.indexes.map((i) => i.name));
    assert.ok(indexNames.has("idx_orders_customer_phone_created"), "Phone+date composite index must exist");
    assert.ok(indexNames.has("idx_orders_awb"), "AWB index must exist");
    assert.ok(indexNames.has("idx_orders_status_created"), "Status+date index must exist");

    // Verify EXPLAIN QUERY PLAN uses indexes (no full table SCAN orders)
    const phonePlan = diag.queryPlans.phoneLookup.join(" ");
    const orderIdPlan = diag.queryPlans.orderIdLookup.join(" ");
    const awbPlan = diag.queryPlans.awbLookup.join(" ");

    assert.match(phonePlan, /SEARCH orders USING INDEX idx_orders_customer_phone_created/i);
    assert.match(orderIdPlan, /SEARCH orders USING (INDEX|PRIMARY KEY)/i);
    assert.match(awbPlan, /SEARCH orders USING INDEX idx_orders_awb/i);
  } finally {
    cleanup();
  }
});

test("Search by customer phone returns all customer orders newest-first and normalizes +91 format", () => {
  const { store, cleanup } = createTestStore();
  try {
    const res = store.searchOrders("+91 98765-00011", "phone", DEFAULT_REFERENCE_DATE);
    assert.equal(res.found, true);
    assert.equal(res.customer?.customer_phone, "9876500011");
    assert.equal(res.customer?.customer_name, "Asha R");
    assert.ok(res.orders.length >= 2, "Asha R must have at least her 2 starter orders");

    // Verify newest-first ordering across all returned orders
    for (let i = 1; i < res.orders.length; i++) {
      assert.ok(
        res.orders[i - 1].created_at >= res.orders[i].created_at,
        `Orders must be newest-first: ${res.orders[i - 1].created_at} >= ${res.orders[i].created_at}`
      );
    }

    const db10233Idx = res.orders.findIndex((o) => o.order_id === "DB10233");
    const db10231Idx = res.orders.findIndex((o) => o.order_id === "DB10231");
    assert.ok(db10233Idx !== -1 && db10231Idx !== -1);
    assert.ok(db10233Idx < db10231Idx, "DB10233 (2026-11-25) must appear before DB10231 (2026-11-20)");
  } finally {
    cleanup();
  }
});

test("Search by Order ID and AWB returns ALL of that customer's orders newest-first and marks matched order", () => {
  const { store, cleanup } = createTestStore();
  try {
    // Case-insensitive Order ID lookup for Asha R's older order DB10231
    const byOrder = store.searchOrders("db10231", "order_id", DEFAULT_REFERENCE_DATE);
    assert.equal(byOrder.found, true);
    assert.equal(byOrder.matchedOrderId, "DB10231");
    assert.equal(byOrder.customer?.customer_phone, "9876500011");
    assert.ok(byOrder.orders.length >= 2, "Order ID search must return all of Asha R's orders");
    assert.equal(byOrder.orders[0].order_id, "DB10233", "Newest order DB10233 must still come first");
    const matchedByOrder = byOrder.orders.find((o) => o.order_id === "DB10231");
    assert.equal(matchedByOrder?.isMatchedOrder, true);
    assert.equal(matchedByOrder?.isDelayedShipment, true, "DB10231 is shipped >7d on 2026-11-28");

    // Case-insensitive AWB lookup for DB10231 (DL883201)
    const byAwb = store.searchOrders("dl883201", "auto", DEFAULT_REFERENCE_DATE);
    assert.equal(byAwb.found, true);
    assert.equal(byAwb.detectedMode, "awb");
    assert.equal(byAwb.matchedOrderId, "DB10231");
    assert.equal(byAwb.customer?.customer_phone, "9876500011");
    assert.ok(byAwb.orders.length >= 2);
    assert.equal(byAwb.orders.find((o) => o.order_id === "DB10231")?.isMatchedOrder, true);

    // Starter returned order AWB lookup (Meera S)
    const byReturnedAwb = store.searchOrders("DL883355", "awb", DEFAULT_REFERENCE_DATE);
    assert.equal(byReturnedAwb.found, true);
    assert.equal(byReturnedAwb.customer?.customer_name, "Meera S");
    assert.equal(byReturnedAwb.orders.find((o) => o.order_id === "DB10234")?.status, "returned");
  } finally {
    cleanup();
  }
});

test("Parameterized search safely rejects SQL injection payloads without affecting database", () => {
  const { store, cleanup } = createTestStore();
  try {
    const injection = store.searchOrders("' OR '1'='1; DROP TABLE orders; --", "auto");
    assert.equal(injection.found, false);
    assert.equal(injection.orders.length, 0);

    // Confirm database table is completely untouched
    const diag = store.getIndexDiagnostics();
    assert.equal(diag.orderCount, 1004);
  } finally {
    cleanup();
  }
});

test("Open tickets panel loads only open tickets, resolves each customer's latest order, and flags delayed + multi-ticket cases", () => {
  const { store, cleanup } = createTestStore();
  try {
    const openTickets = store.getOpenTickets(DEFAULT_REFERENCE_DATE);
    assert.ok(openTickets.length >= 20, "Should include open tickets from tickets.csv");
    assert.ok(
      openTickets.every((t) => t.status === "open"),
      "Closed tickets must not appear in open tickets list"
    );

    // Starter ticket T501 (Asha R): latest order is DB10233 (packed), while older order DB10231 is delayed (>7d)
    const t501 = openTickets.find((t) => t.ticket_id === "T501");
    assert.ok(t501, "Starter ticket T501 must be present");
    assert.equal(t501.customerName, "Asha R");
    assert.equal(t501.latestOrder?.order_id, "DB10233");
    assert.equal(t501.latestOrder?.status, "packed");
    assert.equal(t501.hasAnyDelayedOrder, true, "Asha R has delayed order DB10231 (>7d)");
    assert.equal(t501.deliveryState, "draft_only");

    // Starter ticket T502 (Meera S): latestOrder must match Meera S's newest order (created_at DESC)
    const t502 = openTickets.find((t) => t.ticket_id === "T502");
    assert.ok(t502, "Starter ticket T502 must be present");
    const meeraOrders = store.searchOrders("9876500033", "phone", DEFAULT_REFERENCE_DATE).orders;
    assert.ok(meeraOrders.some((o) => o.order_id === "DB10234"), "Original DB10234 must remain in Meera S's order history");
    assert.equal(
      t502.latestOrder?.order_id,
      meeraOrders[0].order_id,
      "T502 must resolve Meera S's truly newest order"
    );
    assert.equal(t502.latestOrder?.status, meeraOrders[0].status);

    // Multi-open-ticket flag check
    const multiTicketEntries = openTickets.filter((t) => t.hasMultipleOpenTickets);
    assert.ok(multiTicketEntries.length >= 2, "Must flag customers with >1 open ticket");
    for (const entry of multiTicketEntries) {
      assert.ok(entry.openTicketCountForCustomer > 1);
    }

    // Delayed shipment flag check with earlier reference date (2026-11-25) -> DB10231 is only 5 days old
    const searchEarly = store.searchOrders("DB10231", "order_id", "2026-11-25T12:00:00");
    const db10231Early = searchEarly.orders.find((o) => o.order_id === "DB10231");
    assert.equal(db10231Early?.isDelayedShipment, false, "On 2026-11-25 DB10231 is only 5 days old (not >7d)");
  } finally {
    cleanup();
  }
});

test("Suggested replies support packed, shipped (normal + delayed), delivered, returned, and missing order", () => {
  const baseTicket = {
    ticket_id: "T999",
    customer_phone: "9876500099",
    channel: "whatsapp",
  };
  const makeOrder = (overrides: Partial<EnrichedOrder>): EnrichedOrder => ({
    order_id: "DB20001",
    customer_phone: "9876500099",
    customer_name: "Priya N",
    created_at: "2026-11-24T10:00:00",
    status: "packed",
    courier: "Delhivery",
    awb: "DL999001",
    pincode: "560034",
    items: "Cold Brew 6-pack x1",
    total: 540,
    ageDays: 4,
    isDelayedShipment: false,
    isMatchedOrder: false,
    ...overrides,
  });

  const packedReply = buildSuggestedReply(baseTicket, makeOrder({ status: "packed", courier: "", awb: "" }));
  assert.match(packedReply, /packed/i);
  assert.match(packedReply, /1–2 business days/i);

  const shippedNormal = buildSuggestedReply(baseTicket, makeOrder({ status: "shipped", isDelayedShipment: false }));
  assert.match(shippedNormal, /shipped via Delhivery/i);
  assert.match(shippedNormal, /DL999001/);

  const shippedDelayed = buildSuggestedReply(
    baseTicket,
    makeOrder({ status: "shipped", ageDays: 9.5, isDelayedShipment: true })
  );
  assert.match(shippedDelayed, /sorry for the delay/i);
  assert.match(shippedDelayed, /escalating/i);

  const deliveredReply = buildSuggestedReply(baseTicket, makeOrder({ status: "delivered" }));
  assert.match(deliveredReply, /marked delivered/i);
  assert.match(deliveredReply, /security|neighbours|family/i);

  const returnedReply = buildSuggestedReply(baseTicket, makeOrder({ status: "returned" }));
  assert.match(returnedReply, /returned to origin/i);
  assert.match(returnedReply, /replacement|refund/i);
  assert.match(returnedReply, /₹540/);

  const noOrderReply = buildSuggestedReply(baseTicket, null);
  assert.match(noOrderReply, /could not locate an order/i);
});

test("Employee reply draft edits persist in SQLite as draft_only (never pretending sent) and can be reset", () => {
  const { store, cleanup } = createTestStore();
  try {
    const customReply = "Hi Asha, we checked DB10233 (packed) and also escalated older order DB10231 with Delhivery.";
    const saved = store.saveTicketReplyDraft("T501", customReply);
    assert.equal(saved.ticket_id, "T501");
    assert.equal(saved.draft_text, customReply);
    assert.equal(saved.deliveryState, "draft_only");

    // Verify open tickets endpoint reflects saved draft and ticket stays open
    const afterSave = store.getOpenTickets(DEFAULT_REFERENCE_DATE);
    const t501 = afterSave.find((t) => t.ticket_id === "T501");
    assert.ok(t501);
    assert.equal(t501.status, "open", "Saving a draft must NOT close the ticket or pretend it was sent");
    assert.equal(t501.activeReplyText, customReply);
    assert.equal(t501.savedDraft?.deliveryState, "draft_only");

    // Resetting clears the saved draft and reverts to status template
    const cleared = store.clearTicketReplyDraft("T501");
    assert.equal(cleared, true);
    const afterReset = store.getOpenTickets(DEFAULT_REFERENCE_DATE);
    const t501Reset = afterReset.find((t) => t.ticket_id === "T501");
    assert.ok(t501Reset);
    assert.equal(t501Reset.savedDraft, null);
    assert.equal(t501Reset.activeReplyText, t501Reset.suggestedReply);

    // Reject unknown ticket ID and empty drafts
    assert.throws(() => store.saveTicketReplyDraft("T_UNKNOWN_999", "hello"), /not found/i);
    assert.throws(() => store.saveTicketReplyDraft("T501", "   "), /cannot be empty/i);
  } finally {
    cleanup();
  }
});

test("Delayed shipped orders returns all 66 delayed shipments by default and supports query + limit", () => {
  const { store, cleanup } = createTestStore();
  try {
    const allDelayed = store.getDelayedShippedOrders(DEFAULT_REFERENCE_DATE);
    assert.equal(allDelayed.length, 66, "Should return all 66 delayed orders (no 50-row cap)");
    assert.ok(allDelayed.every((o) => o.status === "shipped" && o.isDelayedShipment));
    assert.ok(allDelayed.some((o) => o.order_id === "DB10231"), "Original delayed order DB10231 must be included");

    const filtered = store.getDelayedShippedOrders(DEFAULT_REFERENCE_DATE, { query: "DB10231" });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].order_id, "DB10231");

    const limited = store.getDelayedShippedOrders(DEFAULT_REFERENCE_DATE, { limit: 10 });
    assert.equal(limited.length, 10);
  } finally {
    cleanup();
  }
});

