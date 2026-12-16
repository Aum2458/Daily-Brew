import React from "react";
import { ArrowRight } from "lucide-react";

interface ModuleCardProps {
  indexLabel: string;
  title: string;
  summary: string;
  folders: string;
  actionLabel: string;
  onOpen: () => void;
}

export function ModuleCard({
  indexLabel,
  title,
  summary,
  folders,
  actionLabel,
  onOpen,
}: ModuleCardProps) {
  return (
    <article className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col justify-between gap-6">
      <div className="space-y-3">
        <p className="text-xs font-medium text-stone-500">{indexLabel}</p>
        <h2
          className="text-xl font-semibold text-stone-900 tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-stone-600">{summary}</p>
        <p className="text-xs font-mono text-stone-500 pt-1">{folders}</p>
      </div>

      <div>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-2 text-sm font-medium text-amber-900 hover:text-amber-700 transition-colors cursor-pointer"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
}
