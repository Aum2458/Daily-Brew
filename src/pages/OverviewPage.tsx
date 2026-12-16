import React, { useEffect, useState } from "react";
import { ArrowRight, Coffee } from "lucide-react";
import {
  DEFAULT_OFFER_TIMEZONE,
  getDiscountPercent,
  getOfferStatus,
  resolveConfiguredOffer,
} from "../../products/offerUtils.ts";
import type { OfferConfig, ProductData } from "../../products/types.ts";
import type { NavigationTarget } from "../components/Navbar.tsx";
import { OfferBanner } from "../components/OfferBanner.tsx";

interface DashboardState {
  products: ProductData[];
  offerConfig: OfferConfig | null;
  evalSummary: {
    model: string;
    baseline: {
      avgInputTokens: number;
      estCostPer1000Inr: number;
      goodAnswers: number;
      totalQuestions: number;
      avgLatencyS: number;
    } | null;
    optimized: {
      avgInputTokens: number;
      estCostPer1000Inr: number;
      goodAnswers: number;
      totalQuestions: number;
      avgLatencyS: number;
    } | null;
  } | null;
  kbCount: number;
  orderStats: {
    orderCount: number;
    openTicketCount: number;
    delayedShippedOrderCount: number;
    multiTicketCustomerCount: number;
    sqliteEngine: string;
  } | null;
}

interface OverviewPageProps {
  onNavigate: (target: NavigationTarget) => void;
}

export function OverviewPage({ onNavigate }: OverviewPageProps) {
  const [data, setData] = useState<DashboardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      fetch("/api/part-a/products").then((r) => {
        if (!r.ok) throw new Error("Part A catalog failed");
        return r.json();
      }),
      fetch("/api/part-b/eval").then((r) => {
        if (!r.ok) throw new Error("Part B eval failed");
        return r.json();
      }),
      fetch("/api/part-b/summary").then((r) => {
        if (!r.ok) throw new Error("Part B summary failed");
        return r.json();
      }),
      fetch("/api/part-c/summary").then((r) => {
        if (!r.ok) throw new Error("Part C summary failed");
        return r.json();
      }),
      fetch("/api/part-c/tickets").then((r) => {
        if (!r.ok) throw new Error("Part C tickets failed");
        return r.json();
      }),
    ])
      .then(([partA, evalData, partBSummary, partCSummary, partCTickets]) => {
        if (!active) return;
        setData({
          products: partA.products ?? [],
          offerConfig: partA.offer ?? null,
          evalSummary: {
            model: evalData.model ?? "gemini-3.5-flash-lite",
            baseline: evalData.summary?.baseline ?? null,
            optimized: evalData.summary?.optimized ?? null,
          },
          kbCount: partBSummary.kbCount ?? 0,
          orderStats: {
            orderCount: partCSummary.indexDiagnostics?.orderCount ?? partCSummary.orderCount ?? 0,
            openTicketCount: partCTickets.totalOpen ?? 0,
            delayedShippedOrderCount:
              partCSummary.validation?.delayedShippedOrderCount ?? 0,
            multiTicketCustomerCount: partCTickets.multiTicketCustomerCount ?? 0,
            sqliteEngine: partCSummary.sqlite?.engine ?? "node:sqlite",
          },
        });
      })
      .catch(() => {
        if (active) {
          setError("Could not load live Daily Brew metrics from the Node.js backend.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const offerConfig = data?.offerConfig ?? null;
  const activeOffer = resolveConfiguredOffer(offerConfig);
  const offerTimeZone = offerConfig?.timezone ?? DEFAULT_OFFER_TIMEZONE;
  const offerStatus = getOfferStatus(activeOffer, new Date(), offerTimeZone);

  const baselineCost = data?.evalSummary?.baseline?.estCostPer1000Inr;
  const improvedCost = data?.evalSummary?.optimized?.estCostPer1000Inr;
  const costReductionPct =
    baselineCost && improvedCost !== undefined && baselineCost > 0
      ? Math.round(((baselineCost - improvedCost) / baselineCost) * 100)
      : null;

  return (
    <main>
      {/* Live Config-Driven Offer Banner (auto-hides outside startDate–endDate in IST) */}
      <OfferBanner offer={activeOffer} timeZone={offerTimeZone} />

      {/* Brand Hero Band — Deep Navy & Coffee Brown with Cream/Caramel Accents */}
      <section className="bg-[#132238] text-[#faf6ef] border-b border-[#1d3251]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs text-[#e3b27f] font-medium">
              Daily Brew Operations &amp; Storefront Hub
            </p>
            <h1
              className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-[#faf6ef]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Small-batch cold brew storefront, grounded AI support, and indexed order operations.
            </h1>
            <p className="text-sm sm:text-base text-stone-300 max-w-2xl leading-relaxed">
              Every figure below is read live from Daily Brew&apos;s JSON product catalog, real Gemini
              benchmark files, and SQLite-indexed order database—connecting storefront, Brew Buddy,
              and internal order support in one workspace.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ section: "products", partAView: "listing" })}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#b86b2b] hover:bg-[#9a5219] text-[#faf6ef] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Cold Brew
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ section: "orders", partCFocus: "all" })}
              className="px-5 py-2.5 text-sm font-medium rounded-lg border border-stone-500 text-[#faf6ef] hover:bg-[#1d3251] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Order Support
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {error && (
          <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Loading Skeleton for Live Stats */}
        {loading && !data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 bg-white border border-[#e5dccd] rounded-xl animate-pulse"
              />
            ))}
          </div>
        )}

        {/* Real Measured Live Metrics Strip (Zero Fake Statistics) */}
        {data && (
          <>
            <section aria-label="Live platform metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#e5dccd] rounded-xl p-5 space-y-1.5">
                <p className="text-xs text-[#6b5b4e]">Storefront Catalog (JSON)</p>
                <p className="text-2xl font-mono tabular-nums font-semibold text-[#132238]">
                  {data.products.length} Products
                </p>
                <p className="text-xs text-[#6b5b4e]">
                  Offer banner:{" "}
                  <span className="font-medium text-[#3b2314] capitalize">{offerStatus}</span>
                </p>
              </div>

              <div className="bg-white border border-[#e5dccd] rounded-xl p-5 space-y-1.5">
                <p className="text-xs text-[#6b5b4e]">Brew Buddy Cost / 1k Qs</p>
                <p className="text-2xl font-mono tabular-nums font-semibold text-[#3b2314]">
                  {improvedCost !== undefined ? `₹${improvedCost.toFixed(2)}` : "Not run"}
                </p>
                <p className="text-xs text-[#6b5b4e] tabular-nums">
                  {costReductionPct !== null && baselineCost !== undefined
                    ? `Down ${costReductionPct}% vs ₹${baselineCost.toFixed(2)} baseline`
                    : `${data.kbCount} validated KB records`}
                </p>
              </div>

              <div className="bg-white border border-[#e5dccd] rounded-xl p-5 space-y-1.5">
                <p className="text-xs text-[#6b5b4e]">Indexed Customer Orders</p>
                <p className="text-2xl font-mono tabular-nums font-semibold text-[#132238]">
                  {data.orderStats?.orderCount.toLocaleString() ?? "0"}
                </p>
                <p className="text-xs text-[#6b5b4e] tabular-nums">
                  {data.orderStats?.delayedShippedOrderCount ?? 0} delayed shipments (&gt;7d)
                </p>
              </div>

              <div className="bg-white border border-[#e5dccd] rounded-xl p-5 space-y-1.5">
                <p className="text-xs text-[#6b5b4e]">Open Support Tickets</p>
                <p className="text-2xl font-mono tabular-nums font-semibold text-[#132238]">
                  {data.orderStats?.openTicketCount ?? 0}
                </p>
                <p className="text-xs text-[#6b5b4e] tabular-nums">
                  {data.orderStats?.multiTicketCustomerCount ?? 0} multi-ticket customers flagged
                </p>
              </div>
            </section>

            {/* Featured JSON-Driven Cold Brew Product Cards */}
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#9a5219]">Part A · Storefront</p>
                  <h2
                    className="text-2xl font-semibold text-[#132238]"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Ready-to-Drink Cold Brew Packs
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ section: "products", partAView: "listing" })}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
                >
                  View catalog &amp; offer banner
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {data.products.length === 0 ? (
                <div className="p-8 bg-white border border-[#e5dccd] rounded-xl text-center text-sm text-[#6b5b4e]">
                  No product JSON files found in /products.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {data.products.map((product) => {
                    const discountPct = getDiscountPercent(product.priceInr, product.mrpInr);
                    return (
                      <div
                        key={product.slug}
                        className="bg-white border border-[#e5dccd] rounded-xl overflow-hidden flex flex-col hover:border-[#b86b2b] transition-colors"
                      >
                        <div className="aspect-[4/3] bg-[#f3ece0] overflow-hidden">
                          {!brokenImages[product.slug] && product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.imageAlt}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [product.slug]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#52321e]">
                              <Coffee className="w-8 h-8 mb-2" />
                              <p className="text-sm font-medium">{product.name}</p>
                            </div>
                          )}
                        </div>

                        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-1.5">
                            <p className="text-xs text-[#6b5b4e]">
                              {product.category} <span aria-hidden="true">·</span> {product.roastProfile}
                            </p>
                            <h3
                              className="text-lg font-semibold text-[#132238]"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {product.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-[#57493f] leading-relaxed">
                              {product.subtitle}
                            </p>
                          </div>

                          <div className="pt-4 border-t border-[#f0e8db] flex items-center justify-between gap-4">
                            <div className="flex items-baseline gap-2 font-mono tabular-nums">
                              <span className="text-lg font-semibold text-[#132238]">
                                ₹{product.priceInr}
                              </span>
                              <span className="text-xs text-stone-400 line-through">
                                ₹{product.mrpInr}
                              </span>
                              {discountPct > 0 && (
                                <span className="text-xs font-sans font-medium text-emerald-800">
                                  {discountPct}% off
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({
                                  section: "products",
                                  partAView: "detail",
                                  productSlug: product.slug,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#3b2314] hover:bg-[#52321e] text-[#faf6ef] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              View Product
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Connected Operations & AI Modules Grid (Direct Access to Parts B & C) */}
            <section className="space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#9a5219]">
                  Connected Workspaces · Parts B &amp; C
                </p>
                <h2
                  className="text-2xl font-semibold text-[#132238]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  AI Customer Support &amp; Order Operations
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* Brew Buddy Live Chat */}
                <div className="bg-white border border-[#e5dccd] rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs text-[#6b5b4e]">Part B · Grounded AI</p>
                    <h3
                      className="text-lg font-semibold text-[#132238]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Brew Buddy Chat
                    </h3>
                    <p className="text-sm text-[#57493f] leading-relaxed">
                      Live Gemini-backed assistant comparing the naive full-KB baseline against
                      top-3 retrieval, Skip-LLM order handover, and caching across {data.kbCount} KB
                      records.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ section: "brew-buddy", partBTab: "chat" })}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors self-start cursor-pointer"
                  >
                    Open Brew Buddy Chat
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Evaluation Results */}
                <div className="bg-white border border-[#e5dccd] rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs text-[#6b5b4e]">Part B · Measured Benchmark</p>
                    <h3
                      className="text-lg font-semibold text-[#132238]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Evaluation Results
                    </h3>
                    <p className="text-sm text-[#57493f] leading-relaxed">
                      {data.evalSummary?.baseline && data.evalSummary?.optimized
                        ? `Measured on 15 questions (${data.evalSummary.model}): Baseline ${data.evalSummary.baseline.goodAnswers}/${data.evalSummary.baseline.totalQuestions} good (₹${data.evalSummary.baseline.estCostPer1000Inr.toFixed(2)}/1k) vs Improved ${data.evalSummary.optimized.goodAnswers}/${data.evalSummary.optimized.totalQuestions} good (₹${data.evalSummary.optimized.estCostPer1000Inr.toFixed(2)}/1k).`
                        : "Review the 15-question benchmark comparing token usage, INR cost, latency, and manual quality ratings."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ section: "evaluation", partBTab: "eval" })}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors self-start cursor-pointer"
                  >
                    View Evaluation Table
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Order Search */}
                <div className="bg-white border border-[#e5dccd] rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs text-[#6b5b4e]">Part C · SQLite Indexed Lookup</p>
                    <h3
                      className="text-lg font-semibold text-[#132238]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Order Search
                    </h3>
                    <p className="text-sm text-[#57493f] leading-relaxed">
                      Search {data.orderStats?.orderCount.toLocaleString() ?? "1,004"} orders by
                      customer phone, order ID, or courier AWB using B-tree indexes and view full
                      customer history newest first.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ section: "orders", partCFocus: "search" })}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors self-start cursor-pointer"
                  >
                    Search Customer Orders
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Support Ticket Management */}
                <div className="bg-white border border-[#e5dccd] rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs text-[#6b5b4e]">Part C · Ticket Queue</p>
                    <h3
                      className="text-lg font-semibold text-[#132238]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Support Ticket Management
                    </h3>
                    <p className="text-sm text-[#57493f] leading-relaxed">
                      Review all {data.orderStats?.openTicketCount ?? 0} open tickets paired with
                      each customer&apos;s latest order status and edit draft replies before copying
                      to WhatsApp or email.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ section: "orders", partCFocus: "tickets" })}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors self-start cursor-pointer"
                  >
                    Manage Open Tickets
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Delayed Orders */}
                <div className="bg-white border border-[#e5dccd] rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs text-[#6b5b4e]">Part C · Exception Monitoring</p>
                    <h3
                      className="text-lg font-semibold text-[#132238]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Delayed Orders (&gt;7 Days)
                    </h3>
                    <p className="text-sm text-[#57493f] leading-relaxed">
                      Inspect {data.orderStats?.delayedShippedOrderCount ?? 0} shipped orders older
                      than 7 days that remain undelivered, with a configurable reference date and
                      one-click customer lookup.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ section: "orders", partCFocus: "delayed" })}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors self-start cursor-pointer"
                  >
                    Inspect Delayed Shipments
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Offer Banner & Storefront Config */}
                <div className="bg-white border border-[#e5dccd] rounded-xl p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <p className="text-xs text-[#6b5b4e]">Part A · Promotion Config</p>
                    <h3
                      className="text-lg font-semibold text-[#132238]"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      Offer Banner Controls
                    </h3>
                    <p className="text-sm text-[#57493f] leading-relaxed">
                      Test both configured offers (Flat 15% off BREW15 and Buy 2 Get 1 Free) across
                      upcoming, active, and expired IST date boundaries.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        section: "products",
                        partAView: "detail",
                        productSlug: "classic-cold-brew",
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors self-start cursor-pointer"
                  >
                    Open Storefront &amp; Offer
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
