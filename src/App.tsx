import React, { useState } from "react";
import { Navbar, type AppSection, type NavigationTarget } from "./components/Navbar";
import { OverviewPage } from "./pages/OverviewPage";
import { PartAPage } from "./pages/PartAPage";
import { PartBPage } from "./pages/PartBPage";
import { PartCPage } from "./pages/PartCPage";

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>("home");
  const [selectedProductSlug, setSelectedProductSlug] = useState<string>("classic-cold-brew");
  const [partAView, setPartAView] = useState<"listing" | "detail">("listing");
  const [partBTab, setPartBTab] = useState<"chat" | "eval" | "kb">("chat");
  const [partCFocus, setPartCFocus] = useState<"all" | "search" | "tickets" | "delayed">("all");

  const handleNavigate = (target: NavigationTarget) => {
    setActiveSection(target.section);
    if (target.productSlug) {
      setSelectedProductSlug(target.productSlug);
    }
    if (target.partAView) {
      setPartAView(target.partAView);
    }
    if (target.partBTab) {
      setPartBTab(target.partBTab);
    } else if (target.section === "evaluation") {
      setPartBTab("eval");
    } else if (target.section === "brew-buddy") {
      setPartBTab("chat");
    }
    if (target.partCFocus) {
      setPartCFocus(target.partCFocus);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#faf6ef] text-[#132238] flex flex-col">
      <Navbar activeSection={activeSection} onNavigate={handleNavigate} />

      <div className="flex-1">
        {activeSection === "home" && <OverviewPage onNavigate={handleNavigate} />}

        {activeSection === "products" && (
          <PartAPage
            initialSlug={selectedProductSlug}
            initialView={partAView}
            onSelectProductSlug={setSelectedProductSlug}
            onViewChange={setPartAView}
          />
        )}

        {(activeSection === "brew-buddy" || activeSection === "evaluation") && (
          <PartBPage
            activeTab={partBTab}
            onTabChange={(tab) => {
              setPartBTab(tab);
              setActiveSection(tab === "eval" ? "evaluation" : "brew-buddy");
            }}
          />
        )}

        {activeSection === "orders" && (
          <PartCPage
            activeView={partCFocus}
            onViewChange={setPartCFocus}
          />
        )}
      </div>

      <footer className="border-t border-[#e5dccd] bg-[#132238] text-stone-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span
              className="text-sm font-semibold text-[#faf6ef]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Daily Brew
            </span>
            <span className="text-stone-500" aria-hidden="true">
              ·
            </span>
            <span>D2C Cold Brew Storefront, Brew Buddy AI &amp; Order Support</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate({ section: "products", partAView: "listing" })}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Products
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({ section: "brew-buddy", partBTab: "chat" })}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Brew Buddy
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({ section: "orders", partCFocus: "all" })}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Order Support
            </button>
            <button
              type="button"
              onClick={() => handleNavigate({ section: "evaluation", partBTab: "eval" })}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Evaluation
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
