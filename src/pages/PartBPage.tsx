import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertTriangle, Search } from "lucide-react";
import { BrewBuddyChat } from "../components/BrewBuddyChat";
import { EvalDashboard } from "../components/EvalDashboard";

interface KbItem {
  id: string;
  topic: string;
  text: string;
  source: "original" | "fictional-demo";
  fictional: boolean;
  note?: string;
  filename: string;
}

interface KbValidationSummary {
  valid: boolean;
  totalFiles: number;
  originalCount: number;
  fictionalCount: number;
  topics: string[];
  errors: { file: string; code: string; message: string }[];
}

interface PartBSummary {
  kbCount: number;
  entries: KbItem[];
  validation: KbValidationSummary;
  baselinePyExists: boolean;
  models: { BASELINE_MODEL: string; FAST_MODEL: string };
}

type PartBTab = "chat" | "eval" | "kb";
type SourceFilter = "all" | "original" | "fictional-demo";

interface PartBPageProps {
  activeTab?: PartBTab;
  onTabChange?: (tab: PartBTab) => void;
}

export function PartBPage({ activeTab: controlledTab, onTabChange }: PartBPageProps = {}) {
  const [internalTab, setInternalTab] = useState<PartBTab>(controlledTab ?? "chat");
  const activeTab = controlledTab ?? internalTab;

  const handleSelectTab = (tab: PartBTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const [data, setData] = useState<PartBSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    fetch("/api/part-b/summary")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch KB summary");
        return res.json();
      })
      .then((json: PartBSummary) => setData(json))
      .catch(() => setError("Could not load Part B data from the server."));
  }, []);

  const filteredEntries = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.entries.filter((entry) => {
      if (sourceFilter !== "all" && entry.source !== sourceFilter) return false;
      if (topicFilter !== "all" && entry.topic !== topicFilter) return false;
      if (
        q.length > 0 &&
        !entry.id.toLowerCase().includes(q) &&
        !entry.topic.toLowerCase().includes(q) &&
        !entry.text.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, sourceFilter, topicFilter, searchQuery]);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-4 border-b border-stone-200 pb-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-stone-500">Part B · Mandatory · Brew Buddy AI</p>
          <h1
            className="text-2xl sm:text-3xl font-semibold text-stone-900"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Brew Buddy Assistant & Cost Benchmark
          </h1>
          <p className="text-sm text-stone-600 max-w-3xl">
            Compares the naive full-KB baseline against the optimized pipeline (Skip-LLM for order
            status, normalized caching, top-3 Hinglish-aware retrieval, and Flash-Lite model
            routing) using real Gemini API token counts.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start w-fit">
          {(
            [
              { id: "chat", label: "Live Chat & Compare" },
              { id: "eval", label: "15-Question Benchmark" },
              { id: "kb", label: `Knowledge Base (${data?.kbCount ?? 18})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "chat" && <BrewBuddyChat />}

      {activeTab === "eval" && <EvalDashboard />}

      {activeTab === "kb" && (
        <div className="space-y-6">
          {error && <p className="text-sm text-red-700">{error}</p>}
          {!data && !error && <p className="text-sm text-stone-500">Loading knowledge base...</p>}

          {data && (
            <>
              <section className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                  {data.validation.valid ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-stone-900">
                      {data.validation.valid
                        ? "Knowledge base validation passed"
                        : `Knowledge base validation found ${data.validation.errors.length} issue(s)`}
                    </p>
                    <p className="text-xs text-stone-600">
                      Checks: valid JSON · required IDs · unique IDs · non-empty fields · all 5
                      original records present
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-stone-600">
                  <span>Total: {data.kbCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>Original: {data.validation.originalCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>Fictional demo: {data.validation.fictionalCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>Topics: {data.validation.topics.length}</span>
                </div>
              </section>

              <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start">
                    {(
                      [
                        { id: "all", label: `All (${data.kbCount})` },
                        { id: "original", label: `Original (${data.validation.originalCount})` },
                        {
                          id: "fictional-demo",
                          label: `Fictional Demo (${data.validation.fictionalCount})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSourceFilter(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          sourceFilter === tab.id
                            ? "bg-white text-stone-900 shadow-xs"
                            : "text-stone-600 hover:text-stone-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <label className="sr-only" htmlFor="kb-topic-filter">
                      Filter by topic
                    </label>
                    <select
                      id="kb-topic-filter"
                      value={topicFilter}
                      onChange={(e) => setTopicFilter(e.target.value)}
                      className="px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg text-stone-800 focus-visible:outline-2 focus-visible:outline-amber-800"
                    >
                      <option value="all">All topics ({data.validation.topics.length})</option>
                      {data.validation.topics.map((topic) => (
                        <option key={topic} value={topic}>
                          {topic}
                        </option>
                      ))}
                    </select>

                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter by ID, topic, or keyword..."
                        className="w-full sm:w-64 pl-9 pr-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-amber-800"
                      />
                    </div>
                  </div>
                </div>

                {filteredEntries.length === 0 ? (
                  <div className="p-8 text-center text-sm text-stone-500">
                    No knowledge-base entries match your current filter.
                  </div>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {filteredEntries.map((entry) => (
                      <li key={entry.id} className="p-5 space-y-2 hover:bg-stone-50/60">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-stone-600">
                            <span className="font-semibold text-stone-900">{entry.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{entry.topic}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-stone-400">/kb/{entry.filename}</span>
                          </div>
                          <span
                            className={
                              entry.fictional
                                ? "text-amber-900 font-medium"
                                : "text-emerald-800 font-medium"
                            }
                          >
                            {entry.fictional ? "Fictional demo data" : "Original assignment record"}
                          </span>
                        </div>
                        <p className="text-sm text-stone-800 leading-relaxed">{entry.text}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      )}
    </main>
  );
}
