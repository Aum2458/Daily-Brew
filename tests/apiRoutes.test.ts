import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";
import express from "express";
import { createApiRouter } from "../server/routes.ts";

async function withApiServer<T>(fn: (baseUrl: string) => Promise<T>): Promise<T> {
  const app = express();
  app.use(express.json());
  app.use("/api", createApiRouter());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    return await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test("GET /api/health and Part A endpoints return valid JSON and reject bad slugs", async () => {
  await withApiServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; sqlite: { supported: boolean } };
    assert.equal(health.status, "ok");
    assert.equal(health.sqlite.supported, true);

    const productsRes = await fetch(`${baseUrl}/api/part-a/products`);
    assert.equal(productsRes.status, 200);
    const productsData = (await productsRes.json()) as {
      products: { slug: string; priceInr: number; mrpInr: number }[];
      offer: { offers: { id: string }[] };
    };
    assert.equal(productsData.products.length, 2);
    const classic = productsData.products.find((p) => p.slug === "classic-cold-brew");
    assert.ok(classic);
    assert.equal(classic.priceInr, 540);
    assert.equal(classic.mrpInr, 600);
    assert.ok(productsData.offer.offers.length >= 2);

    const badSlugRes = await fetch(`${baseUrl}/api/part-a/products/../../etc/passwd`);
    assert.ok(badSlugRes.status === 400 || badSlugRes.status === 404);

    const missingSlugRes = await fetch(`${baseUrl}/api/part-a/products/non-existent-brew`);
    assert.equal(missingSlugRes.status, 404);
  });
});

test("Part B summary, eval, and chat validation/0-token handover endpoints work end-to-end", async () => {
  await withApiServer(async (baseUrl) => {
    const summaryRes = await fetch(`${baseUrl}/api/part-b/summary`);
    assert.equal(summaryRes.status, 200);
    const summary = (await summaryRes.json()) as {
      kbCount: number;
      baselinePyExists: boolean;
      validation: { valid: boolean; originalCount: number };
    };
    assert.equal(summary.kbCount, 18);
    assert.equal(summary.validation.valid, true);
    assert.equal(summary.validation.originalCount, 5);
    assert.equal(summary.baselinePyExists, true);

    const evalRes = await fetch(`${baseUrl}/api/part-b/eval`);
    assert.equal(evalRes.status, 200);
    const evalData = (await evalRes.json()) as {
      questions: unknown[];
      baseline: unknown[] | null;
      optimized: unknown[] | null;
    };
    assert.equal(evalData.questions.length, 15);
    assert.equal(evalData.baseline?.length, 15);
    assert.equal(evalData.optimized?.length, 15);

    // Input validation on POST /api/part-b/chat
    const emptyChatRes = await fetch(`${baseUrl}/api/part-b/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "   ", mode: "optimized" }),
    });
    assert.equal(emptyChatRes.status, 400);

    // Live 0-token order-status handover via API
    const handoverRes = await fetch(`${baseUrl}/api/part-b/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "Where is my order? Can you check my order status?",
        mode: "optimized",
      }),
    });
    assert.equal(handoverRes.status, 200);
    const handover = (await handoverRes.json()) as {
      optimized: { strategy: string; input_tokens: number; answer: string };
    };
    assert.equal(handover.optimized.strategy, "skip-llm-order-status");
    assert.equal(handover.optimized.input_tokens, 0);
    assert.match(handover.optimized.answer, /support team/i);
  });
});

test("Part C summary, indexed search, SQL injection safety, and ticket draft CRUD work via HTTP", async () => {
  await withApiServer(async (baseUrl) => {
    const summaryRes = await fetch(`${baseUrl}/api/part-c/summary`);
    assert.equal(summaryRes.status, 200);
    const summary = (await summaryRes.json()) as {
      orderCount: number;
      ticketCount: number;
      indexDiagnostics: { queryPlans: { phoneLookup: string[]; awbLookup: string[] } };
    };
    assert.equal(summary.orderCount, 1004);
    assert.equal(summary.ticketCount, 30);
    assert.match(summary.indexDiagnostics.queryPlans.phoneLookup.join(" "), /USING INDEX/i);
    assert.match(summary.indexDiagnostics.queryPlans.awbLookup.join(" "), /USING INDEX/i);

    // Search by phone, order ID, AWB
    const phoneRes = await fetch(`${baseUrl}/api/part-c/search?q=9876500011&mode=phone`);
    assert.equal(phoneRes.status, 200);
    const phoneData = (await phoneRes.json()) as { found: boolean; orders: { order_id: string }[] };
    assert.equal(phoneData.found, true);
    assert.ok(phoneData.orders.length >= 2);

    const orderRes = await fetch(`${baseUrl}/api/part-c/search?q=DB10231&mode=order_id`);
    assert.equal(orderRes.status, 200);
    const orderData = (await orderRes.json()) as { found: boolean; matchedOrderId: string };
    assert.equal(orderData.found, true);
    assert.equal(orderData.matchedOrderId, "DB10231");

    const awbRes = await fetch(`${baseUrl}/api/part-c/search?q=DL883201&mode=awb`);
    assert.equal(awbRes.status, 200);
    const awbData = (await awbRes.json()) as { found: boolean; matchedOrderId: string };
    assert.equal(awbData.found, true);
    assert.equal(awbData.matchedOrderId, "DB10231");

    // SQL injection payload via query string
    const sqliRes = await fetch(
      `${baseUrl}/api/part-c/search?q=${encodeURIComponent("' OR '1'='1; DROP TABLE orders; --")}&mode=auto`
    );
    assert.equal(sqliRes.status, 200);
    const sqliData = (await sqliRes.json()) as { found: boolean; orders: unknown[] };
    assert.equal(sqliData.found, false);
    assert.equal(sqliData.orders.length, 0);

    // Invalid mode & invalid referenceDate return 400
    const badModeRes = await fetch(`${baseUrl}/api/part-c/search?q=DB10231&mode=invalid`);
    assert.equal(badModeRes.status, 400);
    const badDateRes = await fetch(`${baseUrl}/api/part-c/tickets?referenceDate=not-a-date`);
    assert.equal(badDateRes.status, 400);

    // Ticket draft PUT + persistence + DELETE restore
    const ticketsBeforeRes = await fetch(`${baseUrl}/api/part-c/tickets`);
    assert.equal(ticketsBeforeRes.status, 200);
    const ticketsBefore = (await ticketsBeforeRes.json()) as {
      tickets: { ticket_id: string; savedDraft: { draft_text: string } | null }[];
    };
    const originalDraft =
      ticketsBefore.tickets.find((t) => t.ticket_id === "T501")?.savedDraft?.draft_text ?? null;

    const testDraft = "API integration draft test for Asha R (draft_only verification).";
    try {
      const saveRes = await fetch(`${baseUrl}/api/part-c/tickets/T501/draft`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftText: testDraft }),
      });
      assert.equal(saveRes.status, 200);
      const saveBody = (await saveRes.json()) as {
        deliveryState: string;
        draft: { draft_text: string };
      };
      assert.equal(saveBody.deliveryState, "draft_only");
      assert.equal(saveBody.draft.draft_text, testDraft);

      const verifyRes = await fetch(`${baseUrl}/api/part-c/tickets`);
      const verifyBody = (await verifyRes.json()) as {
        tickets: { ticket_id: string; activeReplyText: string }[];
      };
      assert.equal(
        verifyBody.tickets.find((t) => t.ticket_id === "T501")?.activeReplyText,
        testDraft
      );
    } finally {
      if (originalDraft) {
        await fetch(`${baseUrl}/api/part-c/tickets/T501/draft`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ draftText: originalDraft }),
        });
      } else {
        await fetch(`${baseUrl}/api/part-c/tickets/T501/draft`, { method: "DELETE" });
      }
    }

    // Delayed orders endpoint returns all 66 delayed shipments by default + supports ?q= and ?limit=
    const delayedAllRes = await fetch(`${baseUrl}/api/part-c/delayed`);
    assert.equal(delayedAllRes.status, 200);
    const delayedAll = (await delayedAllRes.json()) as {
      totalDelayed: number;
      count: number;
      orders: { order_id: string }[];
    };
    assert.equal(delayedAll.totalDelayed, 66);
    assert.equal(delayedAll.count, 66);
    assert.equal(delayedAll.orders.length, 66);

    const delayedQueryRes = await fetch(`${baseUrl}/api/part-c/delayed?q=DB10231`);
    assert.equal(delayedQueryRes.status, 200);
    const delayedQuery = (await delayedQueryRes.json()) as { count: number; totalDelayed: number };
    assert.equal(delayedQuery.totalDelayed, 66);
    assert.equal(delayedQuery.count, 1);

    const delayedLimitRes = await fetch(`${baseUrl}/api/part-c/delayed?limit=15`);
    assert.equal(delayedLimitRes.status, 200);
    const delayedLimit = (await delayedLimitRes.json()) as { count: number; totalDelayed: number };
    assert.equal(delayedLimit.totalDelayed, 66);
    assert.equal(delayedLimit.count, 15);

    const badLimitRes = await fetch(`${baseUrl}/api/part-c/delayed?limit=-5`);
    assert.equal(badLimitRes.status, 400);
  });
});

