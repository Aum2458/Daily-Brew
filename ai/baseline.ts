import { GEMINI_MODELS, getGeminiClient } from "./geminiClient.ts";
import { loadKbEntries, loadKbRaw } from "./kbLoader.ts";
import { calculateQuestionCostInr } from "./pricing.ts";
import type { BrewBuddyResult } from "./types.ts";

/**
 * Exact system prompt preserved from baseline.py in the assignment PDF.
 */
export function buildBaselineSystemPrompt(kbText: string): string {
  return `You are Brew Buddy, the friendly assistant for Daily Brew coffee.
Answer ONLY using the knowledge base below. If the answer is not in it, say you are not sure and offer to connect the customer to the support team.
Never give medical advice.

KNOWLEDGE BASE:
${kbText}`;
}

/**
 * Naive Baseline implementation mirroring baseline.py:
 * - Loads the ENTIRE knowledge base (all 18 JSON records) on every request
 * - Uses the exact same provider and Gemini model as the improved version for a fair comparison
 * - Records actual Gemini response usage metadata and latency rounded to 2 decimal places
 */
export async function answerBaseline(question: string): Promise<BrewBuddyResult> {
  const kbRaw = loadKbRaw();
  const allIds = loadKbEntries().map((e) => e.id);
  const systemPrompt = buildBaselineSystemPrompt(kbRaw);
  const model = GEMINI_MODELS.EVAL_MODEL;

  const startMs = Date.now();
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create({
    model,
    input: question,
    system_instruction: systemPrompt,
    store: false,
  });

  const latencyS = Number(((Date.now() - startMs) / 1000).toFixed(2));
  const answerText =
    interaction.output_text?.trim() || "I am not sure. Let me connect you to our support team.";
  const inputTokens = interaction.usage?.total_input_tokens ?? 0;
  const thoughtTokens = interaction.usage?.total_thought_tokens ?? 0;
  const outputTokens = (interaction.usage?.total_output_tokens ?? 0) + thoughtTokens;

  return {
    question,
    answer: answerText,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    thought_tokens: thoughtTokens,
    latency_s: latencyS,
    mode: "baseline",
    model_used: model,
    provider: "Google Gemini API",
    usage_source: "gemini_usage_metadata",
    strategy: "baseline-full-kb",
    retrieved_kb_ids: allIds,
    estimated_cost_inr: calculateQuestionCostInr(model, inputTokens, outputTokens),
    grade: null,
  };
}
