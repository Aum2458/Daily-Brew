import React, { useEffect, useState } from "react";
import { Play, Loader2, Check, X, CheckCircle2, AlertTriangle } from "lucide-react";
import type { ChatResult } from "./BrewBuddyChat";

interface EvalQuestion {
  index: number;
  question: string;
  category: string;
  expected: string;
}

interface BenchmarkSummary {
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

interface EvalValidation {
  valid: boolean;
  questionCount: number;
  expectedCount: number;
  categoryCounts: Record<string, number>;
  manualSheetPresent: boolean;
  errors: { code: string; message: string }[];
}

interface EvalResultItem extends ChatResult {
  grade?: "good" | "bad" | null;
  reason?: string;
}

interface EvalPayload {
  questions: EvalQuestion[];
  baseline: EvalResultItem[];
  optimized: EvalResultItem[];
  validation?: EvalValidation;
  provider?: string;
  model?: string;
  summary: {
    baseline: BenchmarkSummary | null;
    optimized: BenchmarkSummary | null;
  };
  pricing: {
    usdToInr: number;
    pricingDate?: string;
    exchangeRateNote?: string;
    formula?: string;
    models: Record<string, { inputUsdPerMillion: number; outputUsdPerMillion: number; label: string }>;
  };
}

export function EvalDashboard() {
  const [data, setData] = useState<EvalPayload | null>(null);
  const [runningTarget, setRunningTarget] = useState<null | "both" | "baseline" | "optimized">(null);
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function loadEval() {
    try {
      const res = await fetch("/api/part-b/eval");
      const json = (await res.json()) as EvalPayload;
      setData(json);

      const drafts: Record<string, string> = {};
      json.baseline.forEach((item, idx) => {
        if (item.reason) drafts[`baseline-${idx}`] = item.reason;
      });
      json.optimized.forEach((item, idx) => {
        if (item.reason) drafts[`optimized-${idx}`] = item.reason;
      });
      setReasonDrafts(drafts);
    } catch {
      setError("Could not load evaluation set.");
    }
  }

  useEffect(() => {
    void loadEval();
  }, []);

  async function handleRun(target: "both" | "baseline" | "optimized") {
    setRunningTarget(target);
    setError(null);
    try {
      const res = await fetch("/api/part-b/eval/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Benchmark run failed.");
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              baseline: json.baseline,
              optimized: json.optimized,
              validation: json.validation ?? prev.validation,
              summary: json.summary,
            }
          : prev
      );
    } catch {
      setError("Network error while running 15-question benchmark.");
    } finally {
      setRunningTarget(null);
    }
  }

  async function handleSaveGrade(
    mode: "baseline" | "optimized",
    index: number,
    grade: "good" | "bad" | null,
    reasonOverride?: string
  ) {
    const key = `${mode}-${index}`;
    const reason = reasonOverride ?? reasonDrafts[key] ?? "";
    try {
      const res = await fetch("/api/part-b/eval/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, index, grade, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save grade.");
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              baseline: json.baseline,
              optimized: json.optimized,
              summary: json.summary,
            }
          : prev
      );
    } catch {
      setError("Failed to save grade.");
    }
  }

  if (!data) {
    return <p className="text-sm text-stone-500">Loading 15-question evaluation suite...</p>;
  }

  const rows = [data.summary.baseline, data.summary.optimized];
  const categorySummary = data.validation
    ? Object.entries(data.validation.categoryCounts)
        .map(([cat, count]) => `${cat} (${count})`)
        .join(" · ")
    : "";

  return (
    <div className="space-y-6">
      {/* Evaluation Set Validation Bar */}
      {data.validation && (
        <section className="bg-white border border-stone-200 rounded-xl p-5 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {data.validation.valid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
              )}
              <p className="text-sm font-semibold text-stone-900">
                {data.validation.valid
                  ? `Evaluation set verified (${data.validation.questionCount} questions · all required categories present)`
                  : `Evaluation set validation found ${data.validation.errors.length} issue(s)`}
              </p>
            </div>
            <p className="text-xs font-mono text-stone-500">
              eval/questions.txt · eval/expected.md · eval/manual_evaluation.md
            </p>
          </div>
          <p className="text-xs text-stone-600">{categorySummary}</p>
        </section>
      )}

      {/* Run controls & summary comparison table */}
      <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-stone-900">
              Baseline vs. Optimized Comparison Table (15 Questions)
            </h2>
            <p className="text-xs text-stone-600">
              Runs real Gemini API calls across <code className="font-mono">eval/questions.txt</code>{" "}
              and syncs <code className="font-mono">eval/manual_evaluation.md</code> automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningTarget !== null}
              onClick={() => void handleRun("both")}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-stone-900 rounded-lg hover:bg-stone-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {runningTarget === "both" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{runningTarget === "both" ? "Running 30 calls..." : "Run Both (15 Qs)"}</span>
            </button>
            <button
              type="button"
              disabled={runningTarget !== null}
              onClick={() => void handleRun("optimized")}
              className="px-3 py-2 text-xs font-medium text-stone-800 bg-stone-100 rounded-lg hover:bg-stone-200 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {runningTarget === "optimized" ? "Running..." : "Run Optimized"}
            </button>
            <button
              type="button"
              disabled={runningTarget !== null}
              onClick={() => void handleRun("baseline")}
              className="px-3 py-2 text-xs font-medium text-stone-800 bg-stone-100 rounded-lg hover:bg-stone-200 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {runningTarget === "baseline" ? "Running..." : "Run Baseline"}
            </button>
          </div>
        </div>

        {error && (
          <div className="px-5 py-3 bg-red-50 border-b border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 text-xs text-stone-500 border-b border-stone-200">
              <tr>
                <th className="py-3 px-4 font-medium">Version</th>
                <th className="py-3 px-4 font-medium text-right">Avg input tokens</th>
                <th className="py-3 px-4 font-medium text-right">Avg output tokens</th>
                <th className="py-3 px-4 font-medium text-right">Est. cost / 1,000 Qs (₹)</th>
                <th className="py-3 px-4 font-medium text-right">Avg latency (s)</th>
                <th className="py-3 px-4 font-medium text-right">Good answers (out of 15)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-mono tabular-nums text-xs">
              {(["Baseline", "Mine (Optimized)"] as const).map((label, idx) => {
                const row = rows[idx];
                return (
                  <tr key={label} className="hover:bg-stone-50/70">
                    <td className="py-3.5 px-4 font-sans font-medium text-sm text-stone-900">
                      {label}
                    </td>
                    <td className="py-3.5 px-4 text-right text-stone-800">
                      {row ? row.avgInputTokens : "Not run"}
                    </td>
                    <td className="py-3.5 px-4 text-right text-stone-800">
                      {row ? row.avgOutputTokens : "Not run"}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-stone-900">
                      {row ? `₹${row.estCostPer1000Inr.toFixed(2)}` : "Not run"}
                    </td>
                    <td className="py-3.5 px-4 text-right text-stone-800">
                      {row ? `${row.avgLatencyS.toFixed(2)}s` : "Not run"}
                    </td>
                    <td className="py-3.5 px-4 text-right text-stone-800">
                      {row
                        ? row.goodAnswers !== null
                          ? `${row.goodAnswers} / ${row.totalQuestions} (${row.gradedCount} graded)`
                          : "Grade below"
                        : "Not run"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 bg-stone-50 border-t border-stone-200 text-xs text-stone-600 space-y-1">
          <p className="font-medium text-stone-800">
            Same Provider & Model: {data.provider ?? "Google Gemini API"} ·{" "}
            <span className="font-mono">{data.model ?? "gemini-3.5-flash-lite"}</span>
          </p>
          <p className="font-mono text-[11px]">
            Formula (USD/question):{" "}
            {data.pricing.formula ??
              "(input_tokens × input_price_per_million + output_tokens × output_price_per_million) / 1,000,000"}
          </p>
          <p className="text-[11px] text-stone-500">
            Model rate ({data.pricing.pricingDate ?? "2026-12-15"}): $
            {data.pricing.models[data.model ?? "gemini-3.5-flash-lite"]?.inputUsdPerMillion ?? 0.1}/1M
            input, $
            {data.pricing.models[data.model ?? "gemini-3.5-flash-lite"]?.outputUsdPerMillion ?? 0.4}/1M
            output · {data.pricing.exchangeRateNote ?? `1 USD = ₹${data.pricing.usdToInr}`}
          </p>
        </div>
      </section>

      {/* Manual Evaluation Sheet (15 questions with Good/Bad + Reason) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-stone-900">
            Manual Evaluation Sheet (15 Questions)
          </h3>
          <p className="text-xs text-stone-500">
            Grades and reasons save to <code className="font-mono">eval/manual_evaluation.md</code>
          </p>
        </div>

        <div className="space-y-4">
          {data.questions.map((q, idx) => {
            const baseRes = data.baseline[idx];
            const optRes = data.optimized[idx];
            const baseKey = `baseline-${idx}`;
            const optKey = `optimized-${idx}`;

            return (
              <article
                key={q.index}
                className="bg-white border border-stone-200 rounded-xl p-5 space-y-4"
              >
                <div className="space-y-1">
                  <p className="text-xs font-mono text-stone-500">
                    Q{q.index} · {q.category}
                  </p>
                  <p className="text-sm font-semibold text-stone-900">{q.question}</p>
                  <p className="text-xs text-stone-600">
                    <span className="font-medium text-stone-800">Expected:</span> {q.expected}
                  </p>
                </div>

                {(baseRes || optRes) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-stone-100">
                    {baseRes && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-stone-700">Baseline Response</span>
                          <span className="font-mono tabular-nums text-stone-500">
                            {baseRes.input_tokens} in · {baseRes.output_tokens} out · {baseRes.latency_s}s
                          </span>
                        </div>
                        <p className="text-xs text-stone-800 leading-relaxed whitespace-pre-line">
                          {baseRes.answer}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleSaveGrade("baseline", idx, "good")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                              baseRes.grade === "good"
                                ? "bg-emerald-700 text-white border-emerald-700"
                                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                            }`}
                          >
                            <Check className="w-3 h-3" /> Good
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveGrade("baseline", idx, "bad")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                              baseRes.grade === "bad"
                                ? "bg-red-700 text-white border-red-700"
                                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                            }`}
                          >
                            <X className="w-3 h-3" /> Bad
                          </button>
                          <input
                            type="text"
                            value={reasonDrafts[baseKey] ?? ""}
                            onChange={(e) =>
                              setReasonDrafts((prev) => ({ ...prev, [baseKey]: e.target.value }))
                            }
                            onBlur={() =>
                              void handleSaveGrade("baseline", idx, baseRes.grade ?? null)
                            }
                            placeholder="Reason (saved on blur)..."
                            className="flex-1 min-w-[160px] px-2.5 py-1 text-xs bg-stone-50 border border-stone-200 rounded-md text-stone-800 placeholder:text-stone-400"
                          />
                        </div>
                      </div>
                    )}

                    {optRes && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-amber-900">
                            Improved Response ({optRes.strategy})
                          </span>
                          <span className="font-mono tabular-nums text-stone-500">
                            {optRes.input_tokens} in · {optRes.output_tokens} out · {optRes.latency_s}s
                          </span>
                        </div>
                        <p className="text-xs text-stone-800 leading-relaxed whitespace-pre-line">
                          {optRes.answer}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleSaveGrade("optimized", idx, "good")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                              optRes.grade === "good"
                                ? "bg-emerald-700 text-white border-emerald-700"
                                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                            }`}
                          >
                            <Check className="w-3 h-3" /> Good
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveGrade("optimized", idx, "bad")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                              optRes.grade === "bad"
                                ? "bg-red-700 text-white border-red-700"
                                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                            }`}
                          >
                            <X className="w-3 h-3" /> Bad
                          </button>
                          <input
                            type="text"
                            value={reasonDrafts[optKey] ?? ""}
                            onChange={(e) =>
                              setReasonDrafts((prev) => ({ ...prev, [optKey]: e.target.value }))
                            }
                            onBlur={() =>
                              void handleSaveGrade("optimized", idx, optRes.grade ?? null)
                            }
                            placeholder="Reason (saved on blur)..."
                            className="flex-1 min-w-[160px] px-2.5 py-1 text-xs bg-stone-50 border border-stone-200 rounded-md text-stone-800 placeholder:text-stone-400"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
