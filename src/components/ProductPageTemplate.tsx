import React, { useEffect, useState } from "react";
import { Check, ChevronDown, Coffee, Minus, Plus, ShoppingBag, Star } from "lucide-react";
import { getDiscountPercent } from "../../products/offerUtils.ts";
import type { ProductData } from "../../products/types.ts";

interface ProductPageTemplateProps {
  product: ProductData;
  onAddToBag?: (product: ProductData, quantity: number) => void;
}

/**
 * Shared, mobile-first (375px+) Product Page Template.
 * Renders 100% of product copy, pricing, imagery, benefits, ingredients,
 * serving instructions, 4 FAQs, and fictional sample reviews from JSON props.
 */
export function ProductPageTemplate({ product, onAddToBag }: ProductPageTemplateProps) {
  const [quantity, setQuantity] = useState(1);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [imageError, setImageError] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Reset per-product UI state cleanly when switching between JSON products
  useEffect(() => {
    setQuantity(1);
    setOpenFaqIdx(0);
    setImageError(false);
    setAddedFeedback(false);
  }, [product.slug]);

  const savingsInr = Math.max(0, product.mrpInr - product.priceInr);
  const discountPct = getDiscountPercent(product.priceInr, product.mrpInr);
  const lineTotal = product.priceInr * quantity;

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length
      : 0;

  const handleAdd = () => {
    onAddToBag?.(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <article
      className="@container bg-[#faf8f5] text-stone-900"
      data-product-slug={product.slug}
    >
      <div className="max-w-5xl mx-auto px-4 @md:px-6 py-6 @2xl:py-10 space-y-10 @2xl:space-y-14">
        {/* Hero Split: Gallery + Contiguous Purchase Module */}
        <section className="grid grid-cols-1 @3xl:grid-cols-12 gap-6 @3xl:gap-10 items-start">
          {/* Left: Product Imagery */}
          <div className="@3xl:col-span-7 space-y-3">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-stone-200/70 border border-stone-200">
              {!imageError && product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-stone-100 to-stone-200 text-stone-600">
                  <Coffee className="w-10 h-10 mb-2 text-stone-500" />
                  <p className="text-sm font-medium text-stone-800">{product.name}</p>
                  <p className="text-xs text-stone-500 mt-1">{product.packSize}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500">
              <span className="font-medium text-stone-700">{product.roastProfile}</span>
              <span aria-hidden="true">·</span>
              <span>{product.tastingNotes}</span>
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="@3xl:col-span-5 bg-white border border-stone-200 rounded-xl p-5 @md:p-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs text-stone-500">
                {product.brand} <span aria-hidden="true">·</span> {product.category}
              </p>
              <h1
                className="text-2xl @2xl:text-[1.75rem] leading-tight font-semibold text-stone-900 text-balance"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {product.name}
              </h1>
              <p className="text-sm text-stone-600 leading-relaxed">{product.subtitle}</p>
            </div>

            {/* Pricing Block */}
            <div className="pt-4 border-t border-stone-100 space-y-1">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl font-mono tabular-nums font-semibold text-stone-900">
                  ₹{product.priceInr}
                </span>
                {savingsInr > 0 && (
                  <>
                    <span className="text-sm font-mono tabular-nums text-stone-400 line-through">
                      MRP ₹{product.mrpInr}
                    </span>
                    <span className="text-xs font-medium text-emerald-800 tabular-nums">
                      Save ₹{savingsInr} ({discountPct}% off)
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-stone-500">
                Inclusive of all taxes · {product.packSize}
              </p>
            </div>

            {/* Key Specs Strip */}
            <dl className="grid grid-cols-2 gap-3 pt-4 border-t border-stone-100 text-xs">
              <div>
                <dt className="text-stone-500">Pack Size</dt>
                <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                  {product.packSize}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Caffeine / 200 ml</dt>
                <dd className="font-mono tabular-nums text-stone-900 mt-0.5">
                  ~{product.caffeineMg} mg
                </dd>
              </div>
            </dl>

            {/* Quantity & Primary CTA (44px+ touch targets for 375px mobile) */}
            <div className="pt-4 border-t border-stone-100 space-y-3">
              <div className="flex items-center gap-3">
                <div
                  className="inline-flex items-center border border-stone-300 rounded-lg bg-stone-50 shrink-0"
                  role="group"
                  aria-label="Select pack quantity"
                >
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-11 h-11 flex items-center justify-center text-stone-700 hover:text-stone-950 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span
                    className="w-9 text-center text-sm font-mono tabular-nums font-medium text-stone-900"
                    aria-live="polite"
                  >
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    className="w-11 h-11 flex items-center justify-center text-stone-700 hover:text-stone-950 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                      Added to Bag
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4 shrink-0" />
                      Add to Bag · ₹{lineTotal}
                    </>
                  )}
                </button>
              </div>

              <p className="text-xs text-stone-500 leading-relaxed">
                {product.shelfLifeNote}. Ships in 1–2 business days · Delivery in 3–7 business days.
              </p>
            </div>
          </div>
        </section>

        {/* Three Benefits */}
        <section aria-labelledby="benefits-heading" className="space-y-4">
          <div className="space-y-1">
            <h2
              id="benefits-heading"
              className="text-xl @2xl:text-2xl font-semibold text-stone-900"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Why Daily Brew
            </h2>
            <p className="text-xs text-stone-500">Three reasons this cold brew stays in the fridge all week.</p>
          </div>

          <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-4">
            {product.benefits.map((benefit, idx) => (
              <div
                key={benefit.title}
                className="bg-white border border-stone-200 rounded-xl p-5 space-y-2"
              >
                <p className="text-xs font-mono tabular-nums text-stone-400">
                  0{idx + 1}.
                </p>
                <h3 className="text-sm font-semibold text-stone-900">{benefit.title}</h3>
                <p className="text-xs text-stone-600 leading-relaxed">{benefit.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Ingredients & How to Serve */}
        <section className="grid grid-cols-1 @2xl:grid-cols-2 gap-6">
          <div className="bg-white border border-stone-200 rounded-xl p-5 @md:p-6 space-y-4">
            <h2
              className="text-lg font-semibold text-stone-900"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Ingredients
            </h2>
            <ul className="divide-y divide-stone-100 text-sm text-stone-700">
              {product.ingredients.map((item) => (
                <li key={item} className="py-2.5 first:pt-0 last:pb-0">
                  {item}
                </li>
              ))}
            </ul>
            <p className="text-xs text-stone-500 pt-3 border-t border-stone-100">
              {product.shelfLifeNote}
            </p>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-5 @md:p-6 space-y-4">
            <h2
              className="text-lg font-semibold text-stone-900"
              style={{ fontFamily: "var(--font-display)" }}
            >
              How to Serve
            </h2>
            <ol className="space-y-3 text-sm text-stone-700">
              {product.howToServe.map((step, idx) => (
                <li key={step} className="flex gap-3 leading-relaxed">
                  <span className="font-mono tabular-nums text-xs text-stone-400 pt-0.5 shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Four FAQs */}
        <section aria-labelledby="faqs-heading" className="bg-white border border-stone-200 rounded-xl overflow-hidden">
          <div className="px-5 @md:px-6 py-4 border-b border-stone-100">
            <h2
              id="faqs-heading"
              className="text-lg font-semibold text-stone-900"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-stone-100">
            {product.faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 @md:px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-medium text-stone-900">{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-stone-500 shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <div
                    className={
                      isOpen
                        ? "px-5 @md:px-6 pb-4 text-xs sm:text-sm text-stone-600 leading-relaxed"
                        : "hidden"
                    }
                  >
                    {faq.answer}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Customer Reviews Block (Explicitly Marked Fictional Demonstration Content) */}
        <section aria-labelledby="reviews-heading" className="space-y-4">
          <div className="flex flex-col @md:flex-row @md:items-end justify-between gap-2">
            <div className="space-y-1">
              <h2
                id="reviews-heading"
                className="text-xl @2xl:text-2xl font-semibold text-stone-900"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Sample Customer Reviews
              </h2>
              <p className="text-xs text-stone-600 max-w-2xl">
                {product.reviewsDisclaimer}
              </p>
            </div>
            <div className="text-xs text-stone-700 font-mono tabular-nums whitespace-nowrap">
              {avgRating.toFixed(1)} / 5.0 · {product.reviews.length} sample reviews
            </div>
          </div>

          <div className="grid grid-cols-1 @2xl:grid-cols-3 gap-4">
            {product.reviews.map((review) => (
              <div
                key={review.id}
                className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div
                    className="flex items-center gap-0.5 text-amber-700"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, starIdx) => (
                      <Star
                        key={starIdx}
                        className={`w-3.5 h-3.5 ${
                          starIdx < review.rating
                            ? "fill-amber-600 text-amber-600"
                            : "text-stone-300"
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-[11px] font-mono tabular-nums text-stone-500">
                      {review.rating}.0
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-100 text-[11px] text-stone-500 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-stone-800">{review.author}</span>
                  <span>
                    {review.city} <span aria-hidden="true">·</span>{" "}
                    <span className="font-mono tabular-nums">{review.date}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </article>
  );
}
