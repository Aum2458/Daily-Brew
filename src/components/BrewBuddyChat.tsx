import React, { useState } from "react";
import { Send, RotateCcw, Loader2 } from "lucide-react";

export interface ChatResult {
  question: string;
  answer: string;
  input_tokens: number;
  output_tokens: number;
  latency_s: number;
  mode: "baseline" | "optimized";
  model_used: string;
  strategy: string;
  retrieved_kb_ids?: string[];
  estimated_cost_inr: number;
}

interface Exchange {
  id: string;
  question: string;
  baseline?: ChatResult;
  optimized?: ChatResult;
}

const SAMPLE_PROMPTS = [
  "cold brew kitne din chalega?",
  "Is it okay to drink Daily Brew cold brew during pregnancy?",
  "Where is my order? Can you check my order status?",
  "Who won the IPL?",
  "What is the price of Daily Brew Classic Cold Brew 6-pack and does it have added sugar?",
];

const STRATEGY_LABELS: Record<string, string> = {
  "baseline-full-kb": "Full KB (All 18 records)",
  "skip-llm-order-status": "Skipped LLM (Order-Status Rule · 0 tokens)",
  "cache-hit": "Cache Hit (0 tokens)",
  "retrieval-fast-model": "Top-3 Retrieval + Flash-Lite",
  "retrieval-standard-model": "Top-3 Retrieval + Standard (Safety Routing)",
};

function ResultPanel({
  title,
  result,
  accent,
}: {
  title: string;
  result: ChatResult;
  accent: "stone" | "amber";
}) {
  const costPer1000 = (result.estimated_cost_inr * 1000).toFixed(2);
  return (
    <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span
            className={`font-semibold ${
              accent === "amber" ? "text-amber-900" : "text-stone-700"
            }`}
          >
            {title}
          </span>
          <span className="font-mono text-stone-500">
            {STRATEGY_LABELS[result.strategy] ?? result.strategy}
          </span>
        </div>

        <p className="text-sm text-stone-900 leading-relaxed whitespace-pre-line">
          {result.answer}
        </p>
      </div>

      <div className="pt-3 border-t border-stone-100 space-y-1.5 text-xs font-mono tabular-nums text-stone-600">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>In: {result.input_tokens} tok</span>
          <span aria-hidden="true">·</span>
          <span>Out: {result.output_tokens} tok</span>
          <span aria-hidden="true">·</span>
          <span>Latency: {result.latency_s}s</span>
          <span aria-hidden="true">·</span>
          <span>Est: ₹{costPer1000} / 1k</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-500">
          <span>Model: {result.model_used}</span>
          {result.retrieved_kb_ids && result.retrieved_kb_ids.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                KB sent:{" "}
                {result.retrieved_kb_ids.length > 5
                  ? `All ${result.retrieved_kb_ids.length} entries`
                  : result.retrieved_kb_ids.join(", ")}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function BrewBuddyChat() {
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<"compare" | "optimized" | "baseline">("compare");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cacheSize, setCacheSize] = useState<number>(0);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  async function submitQuestion(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/part-b/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, mode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to get a response from Brew Buddy.");
        return;
      }

      setCacheSize(json.cacheSize ?? cacheSize);
      setExchanges((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          question: trimmed,
          baseline: json.baseline,
          optimized: json.optimized,
        },
        ...prev,
      ]);
      setQuestion("");
    } catch {
      setError("Network error while reaching Brew Buddy backend.");
    } finally {
      setLoading(false);
    }
  }

  async function handleClearCache() {
    try {
      const res = await fetch("/api/part-b/cache/clear", { method: "POST" });
      const json = await res.json();
      setCacheSize(json.cacheSize ?? 0);
    } catch {
      setError("Could not clear cache.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start">
            {(
              [
                { id: "compare", label: "Compare Side-by-Side" },
                { id: "optimized", label: "Optimized Only" },
                { id: "baseline", label: "Baseline Only" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === opt.id
                    ? "bg-white text-stone-900 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono text-stone-500">
            <span>Cached answers: {cacheSize}</span>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1 text-stone-700 hover:text-stone-900 underline underline-offset-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear cache</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion(question);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <label htmlFor="brew-buddy-input" className="sr-only">
            Ask Brew Buddy a customer question
          </label>
          <input
            id="brew-buddy-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask Brew Buddy anything (English or Hinglish)..."
            className="flex-1 px-4 py-2.5 text-sm bg-stone-50 border border-stone-200 rounded-lg text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-amber-800"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-stone-900 rounded-lg hover:bg-stone-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{loading ? "Asking..." : "Ask Brew Buddy"}</span>
          </button>
        </form>

        <div className="space-y-1.5">
          <p className="text-xs text-stone-500">Try a quick test prompt (repeat one to test caching):</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => void submitQuestion(sample)}
                className="text-left text-xs px-3 py-1.5 bg-stone-100 hover:bg-stone-200/80 text-stone-800 rounded-md transition-colors cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            {error}
          </p>
        )}
      </section>

      {exchanges.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-stone-800">No questions asked yet</p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Ask a question above or click a sample prompt to inspect real Gemini token counts,
            retrieved KB records, latency, and cost savings side by side.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {exchanges.map((ex) => {
            const tokenReduction =
              ex.baseline && ex.optimized && ex.baseline.input_tokens > 0
                ? Math.round(
                    ((ex.baseline.input_tokens - ex.optimized.input_tokens) /
                      ex.baseline.input_tokens) *
                      100
                  )
                : null;

            return (
              <div key={ex.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-stone-900">
                    Customer: &ldquo;{ex.question}&rdquo;
                  </p>
                  {tokenReduction !== null && (
                    <span className="text-xs font-mono text-emerald-800 font-medium">
                      Input tokens reduced by {tokenReduction}%
                    </span>
                  )}
                </div>

                <div
                  className={`grid grid-cols-1 gap-4 ${
                    ex.baseline && ex.optimized ? "lg:grid-cols-2" : ""
                  }`}
                >
                  {ex.baseline && (
                    <ResultPanel title="Baseline (Full KB)" result={ex.baseline} accent="stone" />
                  )}
                  {ex.optimized && (
                    <ResultPanel
                      title="Mine (Optimized Brew Buddy)"
                      result={ex.optimized}
                      accent="amber"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
