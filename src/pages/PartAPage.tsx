import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Coffee, Monitor, ShoppingBag, Smartphone, X } from "lucide-react";
import {
  DEFAULT_OFFER_TIMEZONE,
  formatDateInTimeZone,
  getDiscountPercent,
  getOfferStatus,
  resolveConfiguredOffer,
} from "../../products/offerUtils.ts";
import type { OfferConfig, ProductData } from "../../products/types.ts";
import { OfferBanner } from "../components/OfferBanner.tsx";
import { ProductPageTemplate } from "../components/ProductPageTemplate.tsx";

interface PartACatalogResponse {
  products: ProductData[];
  offer: OfferConfig | null;
}

interface BagItem {
  slug: string;
  name: string;
  priceInr: number;
  quantity: number;
}

interface PartAPageProps {
  initialSlug?: string;
  initialView?: "listing" | "detail";
  onSelectProductSlug?: (slug: string) => void;
  onViewChange?: (view: "listing" | "detail") => void;
}

export function PartAPage({
  initialSlug = "classic-cold-brew",
  initialView = "listing",
  onSelectProductSlug,
  onViewChange,
}: PartAPageProps) {
  const [catalog, setCatalog] = useState<PartACatalogResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug);
  const [viewMode, setViewMode] = useState<"listing" | "detail">(initialView);
  const [selectedOfferId, setSelectedOfferId] = useState<string | undefined>(undefined);
  const [dateOverride, setDateOverride] = useState<string>("");
  const [viewportMode, setViewportMode] = useState<"desktop" | "mobile375">("desktop");
  const [bag, setBag] = useState<BagItem[]>([]);
  const [showBagPanel, setShowBagPanel] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedSlug(initialSlug);
  }, [initialSlug]);

  useEffect(() => {
    setViewMode(initialView);
  }, [initialView]);

  useEffect(() => {
    fetch("/api/part-a/products")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load product catalog.");
        return res.json() as Promise<PartACatalogResponse>;
      })
      .then((json) => {
        setCatalog(json);
        if (json.products.length > 0 && !json.products.some((p) => p.slug === selectedSlug)) {
          setSelectedSlug(json.products[0].slug);
        }
        if (json.offer?.activeOfferId) {
          setSelectedOfferId(json.offer.activeOfferId);
        }
      })
      .catch(() => setError("Could not load Part A product JSON files."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openProductDetail = (slug: string) => {
    setSelectedSlug(slug);
    setViewMode("detail");
    onSelectProductSlug?.(slug);
    onViewChange?.("detail");
  };

  const openProductListing = () => {
    setViewMode("listing");
    onViewChange?.("listing");
  };

  const activeProduct =
    catalog?.products.find((p) => p.slug === selectedSlug) ?? catalog?.products[0] ?? null;

  const offerConfig = catalog?.offer ?? null;
  const offerTimeZone = offerConfig?.timezone ?? DEFAULT_OFFER_TIMEZONE;
  const activeOffer = resolveConfiguredOffer(offerConfig, selectedOfferId);

  const effectiveDate: string | Date = dateOverride ? dateOverride : new Date();
  const formattedEffectiveDay = formatDateInTimeZone(effectiveDate, offerTimeZone) ?? "";
  const offerStatus = getOfferStatus(activeOffer, effectiveDate, offerTimeZone);

  const handleAddToBag = (product: ProductData, quantity: number) => {
    setBag((prev) => {
      const existing = prev.find((item) => item.slug === product.slug);
      if (existing) {
        return prev.map((item) =>
          item.slug === product.slug
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          slug: product.slug,
          name: product.name,
          priceInr: product.priceInr,
          quantity,
        },
      ];
    });
  };

  const totalBagCount = bag.reduce((sum, item) => sum + item.quantity, 0);
  const totalBagInr = bag.reduce((sum, item) => sum + item.priceInr * item.quantity, 0);

  return (
    <main className="pb-12">
      {/* Storefront Controls Bar: Listing/Detail Switcher, Product Switcher, Offer Tester, 375px Preview, Bag */}
      <div className="bg-white border-b border-[#e5dccd]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs text-[#6b5b4e]">
                Part A · JSON-Driven Product Listing, Shared Template &amp; Offer Banner
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openProductListing}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === "listing"
                      ? "bg-[#132238] text-[#faf6ef]"
                      : "bg-[#f3ece0] text-[#3b2314] hover:bg-[#e8dcc9]"
                  }`}
                >
                  All Products ({catalog?.products.length ?? 2})
                </button>
                {catalog?.products.map((product) => (
                  <button
                    key={product.slug}
                    type="button"
                    onClick={() => openProductDetail(product.slug)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      viewMode === "detail" && activeProduct?.slug === product.slug
                        ? "bg-[#3b2314] text-[#faf6ef]"
                        : "bg-[#f3ece0] text-[#3b2314] hover:bg-[#e8dcc9]"
                    }`}
                  >
                    {product.name.replace(", 200 ml × 6 pack", "")}
                  </button>
                ))}
                {viewMode === "detail" && activeProduct && (
                  <span className="text-[11px] font-mono text-[#6b5b4e]">
                    /products/{activeProduct.slug}.json
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div
                className="inline-flex items-center gap-1 p-1 bg-[#f3ece0] rounded-lg"
                role="group"
                aria-label="Preview viewport width"
              >
                <button
                  type="button"
                  onClick={() => setViewportMode("desktop")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    viewportMode === "desktop"
                      ? "bg-white text-[#132238] shadow-xs"
                      : "text-[#6b5b4e] hover:text-[#132238]"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setViewportMode("mobile375")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    viewportMode === "mobile375"
                      ? "bg-white text-[#132238] shadow-xs"
                      : "text-[#6b5b4e] hover:text-[#132238]"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  375px
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowBagPanel((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6c7b2] bg-white text-[#132238] hover:bg-[#faf6ef] font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Bag (<span className="font-mono tabular-nums">{totalBagCount}</span>)
              </button>
            </div>
          </div>

          {/* Offer Banner Config Switcher & Date Boundary Tester */}
          {offerConfig && activeOffer && (
            <div className="pt-3 border-t border-[#f0e8db] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#6b5b4e]">Offer config (/products/offer.json):</span>
                {offerConfig.offers.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedOfferId(item.id)}
                    className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeOffer.id === item.id
                        ? "bg-[#9a5219] text-[#faf6ef] font-medium"
                        : "bg-[#f3ece0] text-[#3b2314] hover:bg-[#e8dcc9]"
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="offer-preview-date" className="text-[#6b5b4e] whitespace-nowrap">
                  Date ({offerTimeZone === "Asia/Kolkata" ? "IST" : offerTimeZone}):
                </label>
                <input
                  id="offer-preview-date"
                  type="date"
                  value={dateOverride || formattedEffectiveDay}
                  onChange={(e) => setDateOverride(e.target.value)}
                  className="px-2 py-1 font-mono text-xs border border-[#d6c7b2] rounded bg-white text-[#132238]"
                />
                <button
                  type="button"
                  onClick={() => setDateOverride("")}
                  className={`underline underline-offset-4 whitespace-nowrap cursor-pointer ${
                    !dateOverride ? "text-[#132238] font-medium" : "text-[#6b5b4e] hover:text-[#132238]"
                  }`}
                >
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setDateOverride("2026-11-25")}
                  className="text-[#6b5b4e] hover:text-[#132238] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Upcoming
                </button>
                <button
                  type="button"
                  onClick={() => setDateOverride("2026-12-15")}
                  className="text-[#6b5b4e] hover:text-[#132238] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setDateOverride("2027-01-05")}
                  className="text-[#6b5b4e] hover:text-[#132238] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Expired
                </button>
                <span
                  className={`font-mono text-[11px] whitespace-nowrap ${
                    offerStatus === "active"
                      ? "text-emerald-800"
                      : offerStatus === "upcoming"
                        ? "text-[#9a5219]"
                        : "text-stone-500"
                  }`}
                >
                  [{offerStatus === "active" ? "active · shown" : `${offerStatus} · hidden`}]
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Optional Demo Bag Summary Bar */}
      {showBagPanel && (
        <div className="bg-[#f3ece0] border-b border-[#e5dccd] px-4 sm:px-6 py-4">
          <div className="max-w-5xl mx-auto space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#132238]">
                Demo Shopping Bag (Preview only — no live payment checkout)
              </p>
              <button
                type="button"
                onClick={() => setShowBagPanel(false)}
                aria-label="Close bag summary"
                className="text-[#6b5b4e] hover:text-[#132238] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {bag.length === 0 ? (
              <p className="text-xs text-[#6b5b4e]">
                Your demo bag is empty. Open any product and click &ldquo;Add to Bag&rdquo; to test cart feedback.
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <ul className="space-y-1">
                  {bag.map((item) => (
                    <li key={item.slug} className="text-[#3b2314]">
                      <span className="font-medium text-[#132238]">{item.name}</span>{" "}
                      <span className="font-mono tabular-nums text-[#6b5b4e]">
                        × {item.quantity} = ₹{item.priceInr * item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono tabular-nums font-semibold text-[#132238]">
                    Subtotal: ₹{totalBagInr}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBag([])}
                    className="text-[#3b2314] hover:text-[#132238] underline underline-offset-4 cursor-pointer"
                  >
                    Clear bag
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="max-w-4xl mx-auto px-4 py-8 text-sm text-red-700">{error}</div>
      )}

      {!catalog && !error && (
        <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
          <div className="h-8 w-64 bg-[#ede4d4] rounded animate-pulse" />
          <div className="h-80 w-full bg-[#ede4d4] rounded-xl animate-pulse" />
        </div>
      )}

      {/* Rendered Storefront (Full Desktop or Exact 375px Mobile Preview Frame) */}
      {catalog && (
        <div
          className={
            viewportMode === "mobile375"
              ? "max-w-[375px] mx-auto mt-6 border border-[#d6c7b2] rounded-2xl overflow-hidden shadow-sm bg-[#faf6ef]"
              : ""
          }
        >
          <OfferBanner
            offer={activeOffer}
            timeZone={offerTimeZone}
            currentDate={dateOverride ? dateOverride : undefined}
          />

          {viewMode === "listing" ? (
            <section className="@container max-w-5xl mx-auto px-4 @md:px-6 py-8 @2xl:py-12 space-y-8">
              <div className="space-y-2 border-b border-[#e5dccd] pb-6">
                <p className="text-xs font-medium text-[#9a5219]">
                  Daily Brew Cold Brew Collection
                </p>
                <h1
                  className="text-2xl @2xl:text-4xl font-semibold text-[#132238]"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Small-Batch Cold Brew, Delivered Chilled
                </h1>
                <p className="text-sm text-[#57493f] max-w-2xl">
                  Every product card and detail page below is rendered dynamically from separate JSON
                  files inside <span className="font-mono">/products</span> using one shared React template.
                </p>
              </div>

              {catalog.products.length === 0 ? (
                <div className="p-10 bg-white border border-[#e5dccd] rounded-xl text-center text-sm text-[#6b5b4e]">
                  No products found in /products.
                </div>
              ) : (
                <div className="grid grid-cols-1 @2xl:grid-cols-2 gap-6">
                  {catalog.products.map((product) => {
                    const discountPct = getDiscountPercent(product.priceInr, product.mrpInr);
                    return (
                      <article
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

                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-1.5">
                            <p className="text-xs text-[#6b5b4e]">
                              {product.category} <span aria-hidden="true">·</span> {product.packSize}
                            </p>
                            <h2
                              className="text-xl font-semibold text-[#132238]"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {product.name}
                            </h2>
                            <p className="text-xs sm:text-sm text-[#57493f] leading-relaxed">
                              {product.subtitle}
                            </p>
                            <p className="text-xs text-[#6b5b4e] pt-1">
                              Tasting notes: {product.tastingNotes}
                            </p>
                          </div>

                          <div className="pt-4 border-t border-[#f0e8db] flex items-center justify-between gap-3">
                            <div className="flex items-baseline gap-2 font-mono tabular-nums">
                              <span className="text-xl font-semibold text-[#132238]">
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
                              onClick={() => openProductDetail(product.slug)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#3b2314] hover:bg-[#52321e] text-[#faf6ef] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              View Details
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            activeProduct && (
              <div>
                <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5">
                  <button
                    type="button"
                    onClick={openProductListing}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3b2314] hover:text-[#9a5219] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Product Listing
                  </button>
                </div>
                <ProductPageTemplate product={activeProduct} onAddToBag={handleAddToBag} />
              </div>
            )
          )}
        </div>
      )}

      {/* Config Rule & How to Update Offers Note */}
      {offerConfig && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 mt-10">
          <div className="bg-white border border-[#e5dccd] rounded-xl p-5 sm:p-6 space-y-2 text-xs text-[#57493f] leading-relaxed">
            <h2 className="text-sm font-semibold text-[#132238]">
              Offer Configuration &amp; Date-Boundary Rule
            </h2>
            <p>{offerConfig.dateBoundaryRule}</p>
            <p>
              To launch or change an offer without modifying React code, edit{" "}
              <span className="font-mono text-[#132238]">/products/offer.json</span>: update{" "}
              <span className="font-mono text-[#132238]">activeOfferId</span> (switching between{" "}
              <span className="font-mono text-[#132238]">brew15-winter</span> and{" "}
              <span className="font-mono text-[#132238]">buy2-get1-free</span>), or edit{" "}
              <span className="font-mono text-[#132238]">title</span>,{" "}
              <span className="font-mono text-[#132238]">description</span>,{" "}
              <span className="font-mono text-[#132238]">discountType</span>,{" "}
              <span className="font-mono text-[#132238]">couponCode</span>,{" "}
              <span className="font-mono text-[#132238]">startDate</span>,{" "}
              <span className="font-mono text-[#132238]">endDate</span>, or set{" "}
              <span className="font-mono text-[#132238]">enabled: false</span> to hide it immediately.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
