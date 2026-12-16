import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DEFAULT_OFFER_TIMEZONE,
  formatDateInTimeZone,
  getOfferStatus,
  isOfferActiveOnDate,
  loadAllProducts,
  loadOfferConfig,
  loadProductBySlug,
  resolveConfiguredOffer,
  validateProductJson,
} from "../products/loader.ts";
import { OfferBanner } from "../src/components/OfferBanner.tsx";
import { ProductPageTemplate } from "../src/components/ProductPageTemplate.tsx";

test("Part A loads two separate product JSON files and both pass schema validation", () => {
  const products = loadAllProducts();
  assert.ok(products.length >= 2, "Expected at least 2 product JSON files");

  const classic = loadProductBySlug("classic-cold-brew");
  const hazelnut = loadProductBySlug("hazelnut-cold-brew");
  assert.ok(classic, "classic-cold-brew.json must exist");
  assert.ok(hazelnut, "hazelnut-cold-brew.json must exist");

  // Required Product 1 exact specs from assignment
  assert.equal(classic.name, "Daily Brew Classic Cold Brew, 200 ml × 6 pack");
  assert.equal(classic.priceInr, 540);
  assert.equal(classic.mrpInr, 600);
  assert.equal(classic.benefits.length, 3);
  assert.equal(classic.faqs.length, 4);
  assert.ok(classic.ingredients.length >= 2);
  assert.ok(classic.howToServe.length >= 2);
  assert.match(classic.reviewsDisclaimer, /fictional/i);

  // Required Product 2 specs
  assert.match(hazelnut.name, /Hazelnut Cold Brew/i);
  assert.equal(hazelnut.benefits.length, 3);
  assert.equal(hazelnut.faqs.length, 4);
  assert.match(hazelnut.reviewsDisclaimer, /fictional/i);

  assert.equal(validateProductJson(classic).valid, true);
  assert.equal(validateProductJson(hazelnut).valid, true);
});

test("Shared ProductPageTemplate renders Classic and Hazelnut JSON files accurately with zero cross-contamination", () => {
  const classic = loadProductBySlug("classic-cold-brew")!;
  const hazelnut = loadProductBySlug("hazelnut-cold-brew")!;

  const classicHtml = renderToStaticMarkup(
    React.createElement(ProductPageTemplate, { product: classic })
  );
  const hazelnutHtml = renderToStaticMarkup(
    React.createElement(ProductPageTemplate, { product: hazelnut })
  );

  // Verify Product 1 rendered content
  assert.ok(classicHtml.includes("Daily Brew Classic Cold Brew, 200 ml × 6 pack"));
  assert.ok(classicHtml.includes("₹540"));
  assert.ok(classicHtml.includes("MRP ₹600"));
  for (const b of classic.benefits) {
    assert.ok(classicHtml.includes(b.title), `Missing Classic benefit: ${b.title}`);
  }
  for (const faq of classic.faqs) {
    assert.ok(classicHtml.includes(faq.question), `Missing Classic FAQ: ${faq.question}`);
  }
  assert.ok(classicHtml.includes("fictional demonstration content"));
  assert.equal(
    classicHtml.includes("Hazelnut Cold Brew"),
    false,
    "Classic page must not contain hardcoded Hazelnut text"
  );

  // Verify Product 2 rendered content from the exact same shared template
  assert.ok(hazelnutHtml.includes("Daily Brew Hazelnut Cold Brew, 200 ml × 6 pack"));
  assert.ok(hazelnutHtml.includes(`₹${hazelnut.priceInr}`));
  assert.ok(hazelnutHtml.includes(`MRP ₹${hazelnut.mrpInr}`));
  assert.ok(hazelnutHtml.includes("Natural roasted hazelnut flavour extract"));
  for (const b of hazelnut.benefits) {
    assert.ok(hazelnutHtml.includes(b.title), `Missing Hazelnut benefit: ${b.title}`);
  }
  for (const faq of hazelnut.faqs) {
    assert.ok(hazelnutHtml.includes(faq.question), `Missing Hazelnut FAQ: ${faq.question}`);
  }
  assert.ok(hazelnutHtml.includes("fictional demonstration content"));
  assert.equal(
    hazelnutHtml.includes("Classic Cold Brew"),
    false,
    "Hazelnut page must not contain hardcoded Classic text"
  );
});

test("Offer config JSON includes both required demonstration offers and explicit IST timezone rule", () => {
  const config = loadOfferConfig();
  assert.ok(config, "products/offer.json must exist");
  assert.equal(config.timezone, DEFAULT_OFFER_TIMEZONE);
  assert.match(config.dateBoundaryRule, /Asia\/Kolkata|IST/i);

  const brew15 = resolveConfiguredOffer(config, "brew15-winter");
  const bogo = resolveConfiguredOffer(config, "buy2-get1-free");

  assert.ok(brew15, "Must include Flat 15% off BREW15 offer");
  assert.equal(brew15.couponCode, "BREW15");
  assert.equal(brew15.discountType, "percentage");
  assert.ok(brew15.title && brew15.description && brew15.startDate && brew15.endDate);

  assert.ok(bogo, "Must include Buy 2 get 1 free offer");
  assert.match(bogo.title, /Buy 2 get 1 free/i);
  assert.equal(bogo.discountType, "bogo");
  assert.ok(bogo.description && bogo.couponCode && bogo.startDate && bogo.endDate);
});

test("OfferBanner respects upcoming, active, expired, and IST timezone midnight boundaries", () => {
  const config = loadOfferConfig()!;
  const brew15 = resolveConfiguredOffer(config, "brew15-winter")!;
  const bogo = resolveConfiguredOffer(config, "buy2-get1-free")!;
  const tz = config.timezone; // Asia/Kolkata (UTC+05:30)

  // 1. Upcoming: 1 second before Dec 1 midnight IST = 2026-11-30T18:29:59Z -> 2026-11-30 IST
  const oneSecBeforeStart = new Date("2026-11-30T18:29:59Z");
  assert.equal(formatDateInTimeZone(oneSecBeforeStart, tz), "2026-11-30");
  assert.equal(getOfferStatus(brew15, oneSecBeforeStart, tz), "upcoming");
  assert.equal(isOfferActiveOnDate(brew15, oneSecBeforeStart, tz), false);
  const upcomingHtml = renderToStaticMarkup(
    React.createElement(OfferBanner, { offer: brew15, timeZone: tz, currentDate: oneSecBeforeStart })
  );
  assert.equal(upcomingHtml, "", "Banner must auto-hide before startDate");

  // 2. Active at exact start boundary: 2026-11-30T18:30:00Z = 2026-12-01 00:00:00 IST
  const exactStartIst = new Date("2026-11-30T18:30:00Z");
  assert.equal(formatDateInTimeZone(exactStartIst, tz), "2026-12-01");
  assert.equal(getOfferStatus(brew15, exactStartIst, tz), "active");
  const activeStartHtml = renderToStaticMarkup(
    React.createElement(OfferBanner, { offer: brew15, timeZone: tz, currentDate: exactStartIst })
  );
  assert.ok(activeStartHtml.includes(brew15.title));
  assert.ok(activeStartHtml.includes("BREW15"));

  // 3. Active mid-window for Buy 2 Get 1 Free
  const activeBogoHtml = renderToStaticMarkup(
    React.createElement(OfferBanner, { offer: bogo, timeZone: tz, currentDate: "2026-12-15" })
  );
  assert.ok(activeBogoHtml.includes("Buy 2 get 1 free"));
  assert.ok(activeBogoHtml.includes(bogo.couponCode));

  // 4. Active at final second of endDate: 2026-12-31T18:29:59Z = 2026-12-31 23:59:59 IST
  const finalSecEndIst = new Date("2026-12-31T18:29:59Z");
  assert.equal(formatDateInTimeZone(finalSecEndIst, tz), "2026-12-31");
  assert.equal(getOfferStatus(brew15, finalSecEndIst, tz), "active");

  // 5. Expired 1 second after endDate: 2026-12-31T18:30:00Z = 2027-01-01 00:00:00 IST
  const oneSecAfterEnd = new Date("2026-12-31T18:30:00Z");
  assert.equal(formatDateInTimeZone(oneSecAfterEnd, tz), "2027-01-01");
  assert.equal(getOfferStatus(brew15, oneSecAfterEnd, tz), "expired");
  assert.equal(isOfferActiveOnDate(brew15, oneSecAfterEnd, tz), false);
  const expiredHtml = renderToStaticMarkup(
    React.createElement(OfferBanner, { offer: brew15, timeZone: tz, currentDate: oneSecAfterEnd })
  );
  assert.equal(expiredHtml, "", "Banner must auto-hide after endDate");

  // 6. Disabled offer stays hidden even during active dates
  const disabledOffer = { ...brew15, enabled: false };
  assert.equal(getOfferStatus(disabledOffer, "2026-12-15", tz), "disabled");
  const disabledHtml = renderToStaticMarkup(
    React.createElement(OfferBanner, { offer: disabledOffer, timeZone: tz, currentDate: "2026-12-15" })
  );
  assert.equal(disabledHtml, "");
});
