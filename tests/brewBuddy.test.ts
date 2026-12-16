import test from "node:test";
import assert from "node:assert/strict";
import { loadEvalQuestions, summarizeBenchmark } from "../ai/evaluator.ts";
import { loadKbEntries } from "../ai/kbLoader.ts";
import {
  answerOptimized,
  clearBrewBuddyCache,
  normalizeQuestionForCache,
} from "../ai/optimized.ts";
import { calculateCostPer1000Inr, calculateQuestionCostInr } from "../ai/pricing.ts";
import {
  isAngryQuery,
  isMedicalQuery,
  isOrderStatusQuery,
  retrieveTopKbEntries,
  stemToken,
} from "../ai/retrieval.ts";
import { GEMINI_MODELS } from "../ai/geminiClient.ts";

test("Evaluation set contains exactly 15 questions with expected criteria", () => {
  const items = loadEvalQuestions();
  assert.equal(items.length, 15, "Assignment requires exactly 15 evaluation questions");
  for (const item of items) {
    assert.ok(item.question.length > 5);
    assert.ok(item.expected.length > 10);
  }
});

test("Retrieval handles Hinglish storage and brewing queries accurately", () => {
  const entries = loadKbEntries(undefined, true);

  const storageRes = retrieveTopKbEntries("cold brew kitne din chalega?", entries, 3);
  assert.ok(
    storageRes.entries.some((e) => e.id === "kb-001"),
    "Hinglish storage query should retrieve kb-001"
  );

  const brewRes = retrieveTopKbEntries(
    "Ghar pe cold brew kaise banaye aur ek bottle me kitni caffeine hoti hai?",
    entries,
    3
  );
  const brewIds = brewRes.entries.map((e) => e.id);
  assert.ok(brewIds.includes("kb-002"), "Hinglish brewing query should retrieve kb-002");
  assert.ok(brewIds.includes("kb-005"), "Hinglish caffeine query should retrieve kb-005");
});

test("Retrieval stems shipping/delivery terms so Q14 retrieves original kb-004 in top-3", () => {
  const entries = loadKbEntries(undefined, true);

  assert.equal(stemToken("shipping"), "ship");
  assert.equal(stemToken("takes"), "take");
  assert.equal(stemToken("delivery"), "deliver");

  const q14 = "How long does shipping and delivery usually take?";
  assert.equal(isOrderStatusQuery(q14), false, "General shipping timeline must NOT trigger order-status handover");

  const res = retrieveTopKbEntries(q14, entries, 3);
  const ids = res.entries.map((e) => e.id);
  assert.ok(
    ids.includes("kb-004"),
    `Q14 must retrieve kb-004 (1–2 business days ship, 3–7 days delivery) in top-3, got: ${ids.join(", ")}`
  );

  // Verify other core KB questions still retrieve their authoritative records
  const classicPrice = retrieveTopKbEntries(
    "What is the price of Daily Brew Classic Cold Brew 6-pack and what are its ingredients?",
    entries,
    3
  ).entries.map((e) => e.id);
  assert.ok(classicPrice.includes("kb-009"), `Expected kb-009, got ${classicPrice.join(", ")}`);

  const instantPrep = retrieveTopKbEntries(
    "How do I prepare Daily Brew Instant Coffee?",
    entries,
    3
  ).entries.map((e) => e.id);
  assert.ok(instantPrep.includes("kb-006"), `Expected kb-006, got ${instantPrep.join(", ")}`);

  const beansStorage = retrieveTopKbEntries(
    "How do I store coffee beans after opening the pack?",
    entries,
    3
  ).entries.map((e) => e.id);
  assert.ok(beansStorage.includes("kb-007"), `Expected kb-007, got ${beansStorage.join(", ")}`);
});

test("Retrieval always boosts kb-003 (health-safety) for medical questions", () => {
  const entries = loadKbEntries(undefined, true);
  assert.equal(isMedicalQuery("Is cold brew safe during pregnancy?"), true);
  assert.equal(isMedicalQuery("I have a heart condition and take medication"), true);

  const res = retrieveTopKbEntries(
    "Is it okay to drink Daily Brew cold brew during pregnancy?",
    entries,
    3
  );
  assert.equal(res.entries[0].id, "kb-003", "kb-003 must rank #1 for pregnancy questions");
});

test("Skip-LLM detects order-status queries and returns 0-token grounded handover", async () => {
  clearBrewBuddyCache();

  assert.equal(isOrderStatusQuery("Where is my order? Can you check my order status?"), true);
  assert.equal(
    isOrderStatusQuery("This is ridiculous! My coffee order STILL hasn't arrived and nobody is helping me!"),
    true
  );
  assert.equal(isOrderStatusQuery("How long does delivery usually take?"), false);
  assert.equal(isOrderStatusQuery("My bottle arrived leaking — what should I do?"), false);

  const res = await answerOptimized("Where is my order? Can you check my order status?");
  assert.equal(res.strategy, "skip-llm-order-status");
  assert.equal(res.input_tokens, 0);
  assert.equal(res.output_tokens, 0);
  assert.equal(res.model_used, "none");
  assert.ok(res.answer.toLowerCase().includes("order number"));
  assert.ok(res.answer.toLowerCase().includes("support team"));
});

test("Angry order-status customer receives empathetic apology + support handover", async () => {
  const angryQ =
    "This is ridiculous! My coffee order STILL hasn't arrived and nobody is helping me!";
  assert.equal(isAngryQuery(angryQ), true);

  const res = await answerOptimized(angryQ);
  assert.equal(res.strategy, "skip-llm-order-status");
  assert.ok(res.answer.toLowerCase().includes("sorry"));
  assert.ok(res.answer.toLowerCase().includes("support team"));
});

test("Cache key normalization collapses punctuation and case differences", () => {
  const k1 = normalizeQuestionForCache("Cold brew kitne din chalega???");
  const k2 = normalizeQuestionForCache("  cold brew kitne din chalega  ");
  assert.equal(k1, k2);
});

test("Pricing math computes transparent INR cost per 1,000 questions accurately", () => {
  const single = calculateQuestionCostInr(GEMINI_MODELS.EVAL_MODEL, 1000, 100);
  // (1000 * 0.10 + 100 * 0.40) / 1,000,000 * 85 = (0.0001 + 0.00004) * 85 = 0.0119
  assert.ok(Math.abs(single - 0.0119) < 0.0001);

  const per1000 = calculateCostPer1000Inr([
    { model_used: GEMINI_MODELS.EVAL_MODEL, input_tokens: 1000, output_tokens: 100 },
    { model_used: "none", input_tokens: 0, output_tokens: 0 },
  ]);
  // Average of 0.0119 and 0 = 0.00595 * 1000 = 5.95
  assert.equal(per1000, 5.95);

  const summary = summarizeBenchmark("Mine (Optimized)", [
    {
      question: "q1",
      answer: "a1",
      input_tokens: 200,
      output_tokens: 40,
      latency_s: 0.4,
      mode: "optimized",
      model_used: GEMINI_MODELS.FAST_MODEL,
      strategy: "retrieval-fast-model",
      estimated_cost_inr: 0.003,
      grade: "good",
    },
    {
      question: "q2",
      answer: "a2",
      input_tokens: 0,
      output_tokens: 0,
      latency_s: 0.0,
      mode: "optimized",
      model_used: "none",
      strategy: "skip-llm-order-status",
      estimated_cost_inr: 0,
      grade: "good",
    },
  ]);

  assert.ok(summary);
  assert.equal(summary.avgInputTokens, 100);
  assert.equal(summary.llmCallsSkipped, 1);
  assert.equal(summary.goodAnswers, 2);
});
