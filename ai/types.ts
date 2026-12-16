export type KbSource = "original" | "fictional-demo";

export interface KbEntry {
  id: string;
  topic: string;
  text: string;
  source: KbSource;
  fictional: boolean;
  note?: string;
  filename: string;
}

export type KbValidationErrorCode =
  | "INVALID_JSON"
  | "MISSING_ID"
  | "DUPLICATE_ID"
  | "EMPTY_FIELD"
  | "MISSING_ORIGINAL_RECORD";

export interface KbValidationError {
  file: string;
  code: KbValidationErrorCode;
  message: string;
}

export interface KbValidationReport {
  valid: boolean;
  directory: string;
  totalFiles: number;
  validEntries: KbEntry[];
  errors: KbValidationError[];
  originalCount: number;
  fictionalCount: number;
  topics: string[];
}

export type BrewBuddyStrategy =
  | "baseline-full-kb"
  | "skip-llm-order-status"
  | "cache-hit"
  | "retrieval-fast-model"
  | "retrieval-standard-model";

export interface BrewBuddyResult {
  question: string;
  answer: string;
  input_tokens: number;
  output_tokens: number;
  thought_tokens?: number;
  latency_s: number;
  mode: "baseline" | "optimized";
  model_used: string;
  provider?: string;
  usage_source?: "gemini_usage_metadata" | "no_llm_call";
  strategy: BrewBuddyStrategy;
  retrieved_kb_ids?: string[];
  estimated_cost_inr: number;
  grade?: "good" | "bad" | null;
  reason?: string;
}

export interface EvalQuestionItem {
  index: number;
  question: string;
  expected: string;
  category: string;
}

export interface EvalValidationError {
  code:
    | "MISSING_FILE"
    | "WRONG_QUESTION_COUNT"
    | "DUPLICATE_QUESTION"
    | "EXPECTED_MISMATCH"
    | "MISSING_CATEGORY"
    | "INVALID_CATEGORY_COUNT"
    | "INVALID_MANUAL_SHEET";
  message: string;
}

export interface EvalValidationReport {
  valid: boolean;
  questionCount: number;
  expectedCount: number;
  categoryCounts: Record<string, number>;
  manualSheetPresent: boolean;
  errors: EvalValidationError[];
}

export interface BenchmarkSummaryRow {
  version: "Baseline" | "Mine (Optimized)";
  totalQuestions: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  estCostPer1000Inr: number;
  avgLatencyS: number;
  goodAnswers: number | null;
  gradedCount: number;
  llmCallsSkipped: number;
  cacheHits: number;
}

export interface ResultsSummaryFile {
  generated_at: string;
  provider: string;
  model: string;
  question_count: number;
  pricing: {
    model: string;
    input_usd_per_million: number;
    output_usd_per_million: number;
    pricing_date: string;
    usd_to_inr: number;
    exchange_rate_note: string;
    formula: string;
  };
  baseline: BenchmarkSummaryRow | null;
  improved: BenchmarkSummaryRow | null;
  comparison: {
    input_token_reduction_pct: number | null;
    cost_reduction_pct: number | null;
    latency_change_pct: number | null;
  };
}
