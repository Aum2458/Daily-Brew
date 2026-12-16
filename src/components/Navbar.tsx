import React from "react";

export type AppSection =
  | "home"
  | "products"
  | "brew-buddy"
  | "orders"
  | "evaluation";

export interface NavigationTarget {
  section: AppSection;
  productSlug?: string;
  partAView?: "listing" | "detail";
  partBTab?: "chat" | "eval" | "kb";
  partCFocus?: "all" | "search" | "tickets" | "delayed";
}

interface NavbarProps {
  activeSection: AppSection;
  onNavigate: (target: NavigationTarget) => void;
}

const NAV_ITEMS: { id: AppSection; label: string; target: NavigationTarget }[] = [
  { id: "home", label: "Home", target: { section: "home" } },
  {
    id: "products",
    label: "Products",
    target: { section: "products", partAView: "listing" },
  },
  {
    id: "brew-buddy",
    label: "Brew Buddy",
    target: { section: "brew-buddy", partBTab: "chat" },
  },
  {
    id: "orders",
    label: "Order Support",
    target: { section: "orders", partCFocus: "all" },
  },
  {
    id: "evaluation",
    label: "Evaluation",
    target: { section: "evaluation", partBTab: "eval" },
  },
];

export function Navbar({ activeSection, onNavigate }: NavbarProps) {
  return (
    <header className="sticky top-0 z-20 bg-[#132238] text-[#faf6ef] border-b border-[#1d3251]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate({ section: "home" })}
          className="text-xl font-semibold tracking-tight text-[#faf6ef] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b86b2b]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Daily Brew
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.target)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? "text-[#faf6ef] border-[#b86b2b]"
                    : "text-stone-300 border-transparent hover:text-white hover:border-stone-500"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ section: "brew-buddy", partBTab: "chat" })}
            className="px-4 py-2 text-sm font-medium text-[#faf6ef] bg-[#b86b2b] hover:bg-[#9a5219] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask Brew Buddy
          </button>
        </div>
      </div>

      {/* Mobile single-line scrollable navigation */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 px-4 pb-2.5 pt-2 overflow-x-auto border-t border-[#1d3251]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.target)}
              className={`text-sm font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? "text-[#faf6ef] border-[#b86b2b]"
                  : "text-stone-300 border-transparent"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
