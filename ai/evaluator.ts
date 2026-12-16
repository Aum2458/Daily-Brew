import fs from "node:fs";
import path from "node:path";
import { answerBaseline } from "./baseline.ts";
import { GEMINI_MODELS } from "./geminiClient.ts";
import { answerOptimized, clearBrewBuddyCache } from "./optimized.ts";
import {
  calculateCostPer1000Inr,
  COST_FORMULA_TEXT,
  EXCHANGE_RATE_NOTE,
  getModelRate,
  PRICING_ASSUMPTION_DATE,
  USD_TO_INR,
} from "./pricing.ts";
import type {
  BenchmarkSummaryRow,
  BrewBuddyResult,
  EvalQuestionItem,
  ResultsSummaryFile,
} from "./types.ts";

const ROOT_DIR = process.cwd();
const EVAL_QUESTIONS_PATH = path.join(ROOT_DIR, "eval", "questions.txt");
const EVAL_EXPECTED_PATH = path.join(ROOT_DIR, "eval", "expected.md");
const MANUAL_SHEET_PATH = path.join(ROOT_DIR, "eval", "manual_evaluation.md");
const RESULTS_DIR = path.join(ROOT_DIR, "results");
const BASELINE_RESULTS_PATH = path.join(RESULTS_DIR, "results_baseline.json");
const IMPROVED_RESULTS_PATH = path.join(RESULTS_DIR, "results_improved.json");
const SUMMARY_RESULTS_PATH = path.join(RESULTS_DIR, "results_summary.json");

function escapeMarkdownCell(value: string): string {
  return value.replace(/\r?\n+/g, " ").replace(/\|/g, "\\|").trim();
}

export function loadEvalQuestions(): EvalQuestionItem[] {
  if (!fs.existsSync(EVAL_QUESTIONS_PATH)) {
    return [];
  }

  const questions = fs
    .readFileSync(EVAL_QUESTIONS_PATH, "utf-8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const expectedMap = new Map<number, { category: string; expected: string }>();
  if (fs.existsSync(EVAL_EXPECTED_PATH)) {
    const lines = fs.readFileSync(EVAL_EXPECTED_PATH, "utf-8").split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/^(\d+)\.\s+\*\*\[([^\]]+)\]\*\*\s+(.+)$/);
      if (match) {
        expectedMap.set(Number(match[1]), {
          category: match[2].trim(),
          expected: match[3].trim(),
        });
      }
    }
  }

  return questions.map((question, i) => {
    const num = i + 1;
    const meta = expectedMap.get(num);
    return {
      index: num,
      question,
      category: meta?.category ?? "General",
      expected: meta?.expected ?? "Answer accurately using only the Daily Brew knowledge base.",
    };
  });
}

export function loadSavedResults(mode: "baseline" | "optimized"): BrewBuddyResult[] {
  const filePath = mode === "baseline" ? BASELINE_RESULTS_PATH : IMPROVED_RESULTS_PATH;
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    return Array.isArray(parsed) ? (parsed as BrewBuddyResult[]) : [];
  } catch {
    return [];
  }
}

export function saveResults(mode: "baseline" | "optimized", results: BrewBuddyResult[]): void {
  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }
  const filePath = mode === "baseline" ? BASELINE_RESULTS_PATH : IMPROVED_RESULTS_PATH;
  fs.writeFileSync(filePath, JSON.stringify(results, null, 2), "utf-8");
}

export function summarizeBenchmark(
  version: "Baseline" | "Mine (Optimized)",
  results: BrewBuddyResult[]
): BenchmarkSummaryRow | null {
  if (results.length === 0) return null;

  const totalQuestions = results.length;
  const avgInputTokens = Math.round(
    results.reduce((sum, r) => sum + r.input_tokens, 0) / totalQuestions
  );
  const avgOutputTokens = Math.round(
    results.reduce((sum, r) => sum + r.output_tokens, 0) / totalQuestions
  );
  const avgLatencyS = Number(
    (results.reduce((sum, r) => sum + r.latency_s, 0) / totalQuestions).toFixed(2)
  );
  const estCostPer1000Inr = calculateCostPer1000Inr(results);

  const graded = results.filter((r) => r.grade === "good" || r.grade === "bad");
  const goodAnswers =
    graded.length > 0 ? graded.filter((r) => r.grade === "good").length : null;

  return {
    version,
    totalQuestions,
    avgInputTokens,
    avgOutputTokens,
    estCostPer1000Inr,
    avgLatencyS,
    goodAnswers,
    gradedCount: graded.length,
    llmCallsSkipped: results.filter((r) => r.strategy === "skip-llm-order-status").length,
    cacheHits: results.filter((r) => r.strategy === "cache-hit").length,
  };
}

export function buildAndSaveSummary(): ResultsSummaryFile {
  const baseline = loadSavedResults("baseline");
  const improved = loadSavedResults("optimized");
  const baselineSummary = summarizeBenchmark("Baseline", baseline);
  const improvedSummary = summarizeBenchmark("Mine (Optimized)", improved);
  const rate = getModelRate(GEMINI_MODELS.EVAL_MODEL);

  const inputTokenReductionPct =
    baselineSummary && improvedSummary && baselineSummary.avgInputTokens > 0
      ? Number(
          (
            ((baselineSummary.avgInputTokens - improvedSummary.avgInputTokens) /
              baselineSummary.avgInputTokens) *
            100
          ).toFixed(1)
        )
      : null;

  const costReductionPct =
    baselineSummary && improvedSummary && baselineSummary.estCostPer1000Inr > 0
      ? Number(
          (
            ((baselineSummary.estCostPer1000Inr - improvedSummary.estCostPer1000Inr) /
              baselineSummary.estCostPer1000Inr) *
            100
          ).toFixed(1)
        )
      : null;

  const latencyChangePct =
    baselineSummary && improvedSummary && baselineSummary.avgLatencyS > 0
      ? Number(
          (
            ((improvedSummary.avgLatencyS - baselineSummary.avgLatencyS) /
              baselineSummary.avgLatencyS) *
            100
          ).toFixed(1)
        )
      : null;

  const summary: ResultsSummaryFile = {
    generated_at: new Date().toISOString(),
    provider: "Google Gemini API",
    model: GEMINI_MODELS.EVAL_MODEL,
    question_count: Math.max(baseline.length, improved.length, loadEvalQuestions().length),
    pricing: {
      model: GEMINI_MODELS.EVAL_MODEL,
      input_usd_per_million: rate.inputUsdPerMillion,
      output_usd_per_million: rate.outputUsdPerMillion,
      pricing_date: PRICING_ASSUMPTION_DATE,
      usd_to_inr: USD_TO_INR,
      exchange_rate_note: EXCHANGE_RATE_NOTE,
      formula: COST_FORMULA_TEXT,
    },
    baseline: baselineSummary,
    improved: improvedSummary,
    comparison: {
      input_token_reduction_pct: inputTokenReductionPct,
      cost_reduction_pct: costReductionPct,
      latency_change_pct: latencyChangePct,
    },
  };

  if (!fs.existsSync(RESULTS_DIR)) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
  }
  fs.writeFileSync(SUMMARY_RESULTS_PATH, JSON.stringify(summary, null, 2), "utf-8");
  return summary;
}

/**
 * Generates and saves eval/manual_evaluation.md keeping Question, Expected answer,
 * Baseline response, Improved response, Good or bad, and Reason cleanly in sync.
 */
export function syncManualEvaluationSheet(): void {
  const questions = loadEvalQuestions();
  const baseline = loadSavedResults("baseline");
  const optimized = loadSavedResults("optimized");

  const header = [
    "# Brew Buddy Manual Evaluation Sheet",
    "",
    "Use this sheet to record honest, side-by-side human grading across all 15 questions in `eval/questions.txt`. This file is automatically synced when you run evaluations or save grades and reasons in the Brew Buddy Benchmark UI.",
    "",
    "| # | Category | Question | Expected answer | Baseline response | Improved response | Good or bad | Reason |",
    "| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :--- |",
  ];

  const rows = questions.map((q, idx) => {
    const base = baseline[idx];
    const opt = optimized[idx];

    const baseAnswer = base ? escapeMarkdownCell(base.answer) : "*(Run benchmark)*";
    const optAnswer = opt ? escapeMarkdownCell(opt.answer) : "*(Run benchmark)*";

    const gradeParts: string[] = [];
    if (base?.grade) gradeParts.push(`Base: ${base.grade}`);
    if (opt?.grade) gradeParts.push(`Opt: ${opt.grade}`);
    const gradeCell = gradeParts.length > 0 ? gradeParts.join(" / ") : "*(Pending)*";

    const reasonParts: string[] = [];
    if (base?.reason?.trim()) reasonParts.push(`Base: ${escapeMarkdownCell(base.reason)}`);
    if (opt?.reason?.trim()) reasonParts.push(`Opt: ${escapeMarkdownCell(opt.reason)}`);
    const reasonCell =
      reasonParts.length > 0 ? reasonParts.join(" · ") : "*(Add reason after review)*";

    return `| ${q.index} | ${escapeMarkdownCell(q.category)} | ${escapeMarkdownCell(q.question)} | ${escapeMarkdownCell(q.expected)} | ${baseAnswer} | ${optAnswer} | ${gradeCell} | ${reasonCell} |`;
  });

  fs.writeFileSync(MANUAL_SHEET_PATH, [...header, ...rows, ""].join("\n"), "utf-8");
}

export async function runEvaluationSuite(
  target: "baseline" | "optimized" | "both"
): Promise<{
  baseline: BrewBuddyResult[];
  optimized: BrewBuddyResult[];
  summaryFile: ResultsSummaryFile;
}> {
  const evalItems = loadEvalQuestions();
  let baselineResults = loadSavedResults("baseline");
  let optimizedResults = loadSavedResults("optimized");

  if (target === "baseline" || target === "both") {
    baselineResults = [];
    for (const item of evalItems) {
      const result = await answerBaseline(item.question);
      baselineResults.push(result);
    }
    saveResults("baseline", baselineResults);
  }

  if (target === "optimized" || target === "both") {
    // Always start with a clean cache so benchmark metrics are 100% honest
    clearBrewBuddyCache();
    optimizedResults = [];
    for (const item of evalItems) {
      const result = await answerOptimized(item.question, { useCache: true });
      optimizedResults.push(result);
    }
    saveResults("optimized", optimizedResults);
  }

  syncManualEvaluationSheet();
  const summaryFile = buildAndSaveSummary();
  return { baseline: baselineResults, optimized: optimizedResults, summaryFile };
}

export function updateSavedGrade(
  mode: "baseline" | "optimized",
  indexZeroBased: number,
  grade: "good" | "bad" | null,
  reason?: string
): BrewBuddyResult[] {
  const results = loadSavedResults(mode);
  if (indexZeroBased < 0 || indexZeroBased >= results.length) {
    throw new Error(`Invalid result index ${indexZeroBased}`);
  }
  results[indexZeroBased] = {
    ...results[indexZeroBased],
    grade,
    reason: reason !== undefined ? reason.trim() : results[indexZeroBased].reason,
  };
  saveResults(mode, results);
  syncManualEvaluationSheet();
  buildAndSaveSummary();
  return results;
}
