import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadKbEntries, loadKbRaw } from "../ai/kbLoader.ts";
import { readCsvFile } from "../orders/csvParser.ts";
import { checkSqliteSupport } from "../server/sqlite.ts";
import type { OfferConfig, ProductData } from "../products/types.ts";

const rootDir = process.cwd();

test("Part B starter: loads all 5 original KB entries from /kb", () => {
  const entries = loadKbEntries();
  assert.ok(entries.length >= 5, "Expected at least 5 starter KB entries");

  const ids = entries.map((e) => e.id);
  for (const expectedId of ["kb-001", "kb-002", "kb-003", "kb-004", "kb-005"]) {
    assert.ok(ids.includes(expectedId), `Missing original KB entry: ${expectedId}`);
  }

  const raw = loadKbRaw();
  assert.ok(raw.includes("Never give medical advice."), "kb-003 safety rule must be preserved");
});

test("Part A starter: loads Classic Cold Brew JSON and Offer Banner config", () => {
  const product = JSON.parse(
    fs.readFileSync(path.join(rootDir, "products", "classic-cold-brew.json"), "utf-8")
  ) as ProductData;

  assert.equal(product.priceInr, 540);
  assert.equal(product.mrpInr, 600);
  assert.equal(product.benefits.length, 3);
  assert.equal(product.faqs.length, 4);

  const offer = JSON.parse(
    fs.readFileSync(path.join(rootDir, "products", "offer.json"), "utf-8")
  ) as OfferConfig;
  assert.ok(offer.startDate && offer.endDate, "Offer config must define start and end dates");
});

test("Part C starter: parses starter orders.csv and tickets.csv cleanly", () => {
  const orders = readCsvFile(path.join(rootDir, "data", "orders.csv"));
  const tickets = readCsvFile(path.join(rootDir, "data", "tickets.csv"));

  assert.ok(orders.length >= 4, "Expected at least 4 starter orders");
  assert.equal(orders[0].order_id, "DB10231");
  assert.equal(orders[0].items, "Cold Brew 6-pack x1");

  assert.ok(tickets.length >= 2, "Expected at least 2 starter tickets");
  assert.equal(tickets[0].ticket_id, "T501");
});

test("Runtime check: built-in Node.js SQLite (node:sqlite) is supported", () => {
  const sqlite = checkSqliteSupport();
  assert.equal(sqlite.supported, true, "Expected node:sqlite to be available in Node 22");
});
