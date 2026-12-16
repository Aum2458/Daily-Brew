/**
 * server/ai/baseline.ts
 *
 * Faithful TypeScript port of the original Python starter code preserved in
 * `reference/baseline.py`.
 *
 * Original Python baseline behaviour retained here:
 *   1. Loads the complete knowledge base from /kb on every question.
 *   2. Includes ALL KB records in the exact original SYSTEM_PROMPT (NO retrieval).
 *   3. Sends the entire knowledge base to Gemini on every call.
 *   4. Records real input_tokens, output_tokens, and latency_s (rounded to 2 decimals).
 *   5. Saves results in JSON format under /results/.
 */

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getGeminiClient, GEMINI_MODELS, isGeminiConfigured } from "../../ai/geminiClient.ts";
import { formatKbForPrompt, loadKbEntries } from "../../ai/kbLoader.ts";
import type { KbEntry } from "../../ai/types.ts";

export interface BaselineLlmResponse {
  answer: string;
  input_tokens: number;
  output_tokens: number;
  thought_tokens?: number;
  model: string;
}

export interface BaselineQuestionResult {
  question: string;
  answer: string;
  input_tokens: number;
  output_tokens: number;
  thought_tokens?: number;
  latency_s: number;
  model: string;
  kb_entries_sent: number;
  kb_entry_ids: string[];
  prompt_chars: number;
  timestamp: string;
}

export type BaselineLlmCaller = (
  systemPrompt: string,
  userQuestion: string
) => Promise<BaselineLlmResponse>;

/**
 * Exact system prompt template from reference/baseline.py.
 */
export const BASELINE_SYSTEM_PROMPT_TEMPLATE = `You are Brew Buddy, the friendly assistant for Daily Brew coffee.
Answer ONLY using the knowledge base below. If the answer is not in it, say you are not sure and offer to connect the customer to the support team.
Never give medical advice.

KNOWLEDGE BASE:
{kb}
`;

/**
 * Builds the naive baseline system prompt containing EVERY validated record in /kb.
 * Intentionally does NOT perform any retrieval or filtering.
 */
export function buildBaselineSystemPrompt(kbDir?: string): {
  systemPrompt: string;
  entries: KbEntry[];
} {
  const entries = loadKbEntries(kbDir, true);
  const fullKbText = formatKbForPrompt(entries);
  const systemPrompt = BASELINE_SYSTEM_PROMPT_TEMPLATE.replace("{kb}", fullKbText);
  return { systemPrompt, entries };
}

/**
 * Calls Google Gemini via the official @google/genai SDK (Interactions API)
 * and extracts real token counts from interaction.usage.
 */
export async function callGeminiBaseline(
  systemPrompt: string,
  userQuestion: string
): Promise<BaselineLlmResponse> {
  if (!isGeminiConfigured()) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please check your environment secrets before running Brew Buddy."
    );
  }

  const ai = getGeminiClient();
  const model = GEMINI_MODELS.BASELINE_MODEL;

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: systemPrompt,
        input: userQuestion,
        store: false,
      });

      const answer = (interaction.output_text ?? "").trim();
      const inputTokens = interaction.usage?.total_input_tokens ?? 0;
      const outputTokens = interaction.usage?.total_output_tokens ?? 0;
      const thoughtTokens = interaction.usage?.total_thought_tokens ?? 0;

      return {
        answer,
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        thought_tokens: thoughtTokens,
        model,
      };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("UNAVAILABLE");
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }

  throw lastError;
}

/**
 * Mirrors answer(question) from reference/baseline.py:
 * Loads the complete KB, embeds ALL records into the system prompt,
 * calls Gemini, and records answer + input_tokens + output_tokens + latency_s.
 */
export async function answerBaseline(
  question: string,
  options?: {
    kbDir?: string;
    caller?: BaselineLlmCaller;
  }
): Promise<BaselineQuestionResult> {
  const trimmedQuestion = question.trim();
  if (!trimmedQuestion) {
    throw new Error("Question cannot be empty.");
  }

  // Step 1 & 2: Load complete KB and inject ALL records into the system prompt
  const { systemPrompt, entries } = buildBaselineSystemPrompt(options?.kbDir);

  // Step 3 & 4: Time the LLM call (whole KB sent on every question)
  const startMs = Date.now();
  const caller = options?.caller ?? callGeminiBaseline;
  const response = await caller(systemPrompt, trimmedQuestion);
  const latencySec = Number(((Date.now() - startMs) / 1000).toFixed(2));

  return {
    question: trimmedQuestion,
    answer: response.answer,
    input_tokens: response.input_tokens,
    output_tokens: response.output_tokens,
    thought_tokens: response.thought_tokens,
    latency_s: latencySec,
    model: response.model,
    kb_entries_sent: entries.length,
    kb_entry_ids: entries.map((e) => e.id),
    prompt_chars: systemPrompt.length,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Saves baseline output(s) to a JSON file inside /results/.
 */
export function saveBaselineResults(
  results: BaselineQuestionResult[],
  outputFilePath: string = path.resolve(process.cwd(), "results", "results_baseline.json")
): string {
  const dir = path.dirname(outputFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(outputFilePath, JSON.stringify(results, null, 2), "utf-8");
  return outputFilePath;
}

// Allow running one test question directly from CLI:
//   npx tsx server/ai/baseline.ts "How do I make cold brew at home?"
const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const cliQuestion =
    process.argv.slice(2).join(" ").trim() || "How do I make cold brew at home?";

  answerBaseline(cliQuestion)
    .then((result) => {
      const savedPath = saveBaselineResults(
        [result],
        path.resolve(process.cwd(), "results", "results_baseline_single_test.json")
      );
      console.log(JSON.stringify({ savedPath, result }, null, 2));
    })
    .catch((err) => {
      console.error("Baseline run failed:", err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
