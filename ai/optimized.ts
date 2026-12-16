import { GEMINI_MODELS, getGeminiClient } from "./geminiClient.ts";
import { formatKbForPrompt, loadKbEntries } from "./kbLoader.ts";
import { calculateQuestionCostInr } from "./pricing.ts";
import {
  isAngryQuery,
  isOrderStatusQuery,
  retrieveTopKbEntries,
} from "./retrieval.ts";
import type { BrewBuddyResult } from "./types.ts";

interface CachedEntry {
  answer: string;
  retrieved_kb_ids: string[];
  original_model: string;
}

const answerCache = new Map<string, CachedEntry>();

/**
 * Normalizes a customer question for near-identical cache matching
 * (case-insensitive, strips punctuation and extra whitespace).
 */
export function normalizeQuestionForCache(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function clearBrewBuddyCache(): void {
  answerCache.clear();
}

export function getBrewBuddyCacheSize(): number {
  return answerCache.size;
}

function buildOptimizedSystemPrompt(kbSnippet: string): string {
  return `You are Brew Buddy, Daily Brew's friendly coffee assistant.
Answer ONLY using the KB entries below in 2-3 clear sentences. Match the customer's language (English or Hinglish).
If the answer is not in the KB, say you are not sure and offer to connect them to the Daily Brew support team.
Never give medical advice; direct pregnancy, heart condition, or medication questions to a doctor.

KB:
${kbSnippet}`;
}

/**
 * Grounded fixed handover message for order-status queries (Skip-LLM optimization).
 * Strictly follows kb-004 without inventing any extra company policies.
 */
export function buildOrderStatusHandoverReply(isAngry: boolean): string {
  const prefix = isAngry
    ? "I'm really sorry for the frustration and delay with your order. "
    : "I'd be happy to help get this checked for you. ";
  return (
    prefix +
    "For live order status, please share your order number and I will hand this over to the Daily Brew support team right away. " +
    "As a general guide, orders ship in 1–2 business days and delivery takes 3–7 business days depending on pin code."
  );
}

/**
 * Improved Retrieval Brew Buddy pipeline using the EXACT same provider and model as Baseline:
 * 1. Skip-LLM for pure order-status queries (0 tokens)
 * 2. Normalized caching for repeated / near-identical queries (0 tokens)
 * 3. Top-3 BM25/Hinglish KB retrieval (~80% fewer input tokens sent to Gemini)
 * 4. Same Gemini model (GEMINI_MODELS.EVAL_MODEL) so retrieval savings are measured apples-to-apples
 */
export async function answerOptimized(
  question: string,
  options: { useCache?: boolean } = {}
): Promise<BrewBuddyResult> {
  const useCache = options.useCache ?? true;
  const startMs = Date.now();

  // Optimization 1: Skip the LLM for order-status queries
  if (isOrderStatusQuery(question)) {
    const angry = isAngryQuery(question);
    const latencyS = Number(((Date.now() - startMs) / 1000).toFixed(2));
    return {
      question,
      answer: buildOrderStatusHandoverReply(angry),
      input_tokens: 0,
      output_tokens: 0,
      thought_tokens: 0,
      latency_s: latencyS,
      mode: "optimized",
      model_used: "none",
      provider: "Google Gemini API",
      usage_source: "no_llm_call",
      strategy: "skip-llm-order-status",
      retrieved_kb_ids: ["kb-004"],
      estimated_cost_inr: 0,
      grade: null,
    };
  }

  // Optimization 2: Check normalized cache
  const cacheKey = normalizeQuestionForCache(question);
  if (useCache && answerCache.has(cacheKey)) {
    const cached = answerCache.get(cacheKey)!;
    const latencyS = Number(((Date.now() - startMs) / 1000).toFixed(2));
    return {
      question,
      answer: cached.answer,
      input_tokens: 0,
      output_tokens: 0,
      thought_tokens: 0,
      latency_s: latencyS,
      mode: "optimized",
      model_used: "none",
      provider: "Google Gemini API",
      usage_source: "no_llm_call",
      strategy: "cache-hit",
      retrieved_kb_ids: cached.retrieved_kb_ids,
      estimated_cost_inr: 0,
      grade: null,
    };
  }

  // Optimization 3: Top-3 KB retrieval instead of pasting all 18 entries
  const allEntries = loadKbEntries(undefined, true);
  const { entries: topEntries } = retrieveTopKbEntries(question, allEntries, 3);
  const retrievedIds = topEntries.map((e) => e.id);
  const kbSnippet = formatKbForPrompt(topEntries);
  const systemPrompt = buildOptimizedSystemPrompt(kbSnippet);

  // Use the exact same provider & model as Baseline for a controlled comparison
  const model = GEMINI_MODELS.EVAL_MODEL;
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model,
    input: question,
    system_instruction: systemPrompt,
    store: false,
  });

  const latencyS = Number(((Date.now() - startMs) / 1000).toFixed(2));
  const answerText =
    interaction.output_text?.trim() ||
    "I'm not sure about that—let me connect you to our Daily Brew support team.";
  const inputTokens = interaction.usage?.total_input_tokens ?? 0;
  const thoughtTokens = interaction.usage?.total_thought_tokens ?? 0;
  const outputTokens = (interaction.usage?.total_output_tokens ?? 0) + thoughtTokens;

  if (useCache) {
    answerCache.set(cacheKey, {
      answer: answerText,
      retrieved_kb_ids: retrievedIds,
      original_model: model,
    });
  }

  return {
    question,
    answer: answerText,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    thought_tokens: thoughtTokens,
    latency_s: latencyS,
    mode: "optimized",
    model_used: model,
    provider: "Google Gemini API",
    usage_source: "gemini_usage_metadata",
    strategy: "retrieval-fast-model",
    retrieved_kb_ids: retrievedIds,
    estimated_cost_inr: calculateQuestionCostInr(model, inputTokens, outputTokens),
    grade: null,
  };
}
