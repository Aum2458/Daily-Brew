import { GEMINI_MODELS } from "./geminiClient.ts";

/**
 * Pricing & Exchange-Rate Assumptions (explicitly dated for transparent reporting).
 *
 * Cost formula per question (USD):
 *   (input_tokens * input_price_per_million + output_tokens * output_price_per_million) / 1,000,000
 *
 * Cost per 1,000 questions (INR):
 *   avg_cost_per_question_usd * 1,000 * USD_TO_INR
 */
export const PRICING_ASSUMPTION_DATE = "2026-12-15";
export const USD_TO_INR = 85;
export const EXCHANGE_RATE_NOTE = "1 USD = ₹85.00 (fixed assumption as of 2026-12-15)";
export const COST_FORMULA_TEXT =
  "(input_tokens × input_price_per_million + output_tokens × output_price_per_million) / 1,000,000";

export interface ModelRate {
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  label: string;
  pricingDate: string;
}

export const MODEL_PRICING: Record<string, ModelRate> = {
  [GEMINI_MODELS.EVAL_MODEL]: {
    inputUsdPerMillion: 0.1,
    outputUsdPerMillion: 0.4,
    label: "Gemini 3.5 Flash-Lite (Google Gemini API — standard Flash-Lite tier rate)",
    pricingDate: PRICING_ASSUMPTION_DATE,
  },
  [GEMINI_MODELS.STANDARD_MODEL]: {
    inputUsdPerMillion: 0.3,
    outputUsdPerMillion: 2.5,
    label: "Gemini 4 Hydrogen (Google Gemini API)",
    pricingDate: PRICING_ASSUMPTION_DATE,
  },
  none: {
    inputUsdPerMillion: 0,
    outputUsdPerMillion: 0,
    label: "No LLM Call (Order-Status Rule / Cache Hit)",
    pricingDate: PRICING_ASSUMPTION_DATE,
  },
};

export function getModelRate(model: string): ModelRate {
  return MODEL_PRICING[model] ?? MODEL_PRICING[GEMINI_MODELS.EVAL_MODEL];
}

export function calculateQuestionCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const rate = getModelRate(model);
  return (
    (inputTokens * rate.inputUsdPerMillion + outputTokens * rate.outputUsdPerMillion) / 1_000_000
  );
}

export function calculateQuestionCostInr(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  return Number((calculateQuestionCostUsd(model, inputTokens, outputTokens) * USD_TO_INR).toFixed(6));
}

export function calculateCostPer1000Inr(
  results: {
    model_used: string;
    input_tokens: number;
    output_tokens: number;
  }[]
): number {
  if (results.length === 0) return 0;
  const totalUsd = results.reduce(
    (sum, r) => sum + calculateQuestionCostUsd(r.model_used, r.input_tokens, r.output_tokens),
    0
  );
  const avgUsd = totalUsd / results.length;
  return Number((avgUsd * 1000 * USD_TO_INR).toFixed(2));
}
