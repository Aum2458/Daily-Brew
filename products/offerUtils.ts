import type { OfferConfig, OfferStatus, PromotionalOffer } from "./types.ts";

export const DEFAULT_OFFER_TIMEZONE = "Asia/Kolkata";

export const OFFER_DATE_BOUNDARY_RULE =
  "Inclusive calendar dates in Asia/Kolkata (IST, UTC+05:30): active from 00:00:00 IST on startDate through 23:59:59 IST on endDate; hidden strictly before startDate and strictly after endDate.";

/**
 * Converts a Date or ISO string into a canonical YYYY-MM-DD calendar date
 * in the specified IANA timezone (defaults to Asia/Kolkata / IST).
 *
 * Pure browser-safe utility (uses standard Intl.DateTimeFormat, zero Node APIs).
 */
export function formatDateInTimeZone(
  input: string | Date = new Date(),
  timeZone: string = DEFAULT_OFFER_TIMEZONE
): string | null {
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }
    input = parsed;
  }

  if (!(input instanceof Date) || Number.isNaN(input.getTime())) {
    return null;
  }

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(input);
}

/**
 * Evaluates whether a promotional offer is upcoming, active, expired, or disabled
 * using inclusive YYYY-MM-DD calendar boundaries in the configured timezone.
 */
export function getOfferStatus(
  offer: PromotionalOffer | null | undefined,
  checkDate: string | Date = new Date(),
  timeZone: string = DEFAULT_OFFER_TIMEZONE
): OfferStatus {
  if (!offer || !offer.enabled) {
    return "disabled";
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(offer.startDate) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(offer.endDate)
  ) {
    return "disabled";
  }

  const currentDay = formatDateInTimeZone(checkDate, timeZone);
  if (!currentDay) {
    return "disabled";
  }

  if (currentDay < offer.startDate) {
    return "upcoming";
  }
  if (currentDay > offer.endDate) {
    return "expired";
  }
  return "active";
}

/**
 * Returns true if and only if the offer is enabled and the current date in the
 * configured timezone falls inclusively within [startDate, endDate].
 */
export function isOfferActiveOnDate(
  offer: PromotionalOffer | null | undefined,
  checkDate: string | Date = new Date(),
  timeZone: string = DEFAULT_OFFER_TIMEZONE
): boolean {
  return getOfferStatus(offer, checkDate, timeZone) === "active";
}

/**
 * Resolves the active configured offer from OfferConfig (either a specific offer ID
 * or the config's activeOfferId, falling back to the first offer in the list).
 */
export function resolveConfiguredOffer(
  config: OfferConfig | null | undefined,
  offerId?: string
): PromotionalOffer | null {
  if (!config) return null;
  const targetId = offerId ?? config.activeOfferId;
  if (Array.isArray(config.offers) && config.offers.length > 0) {
    const found = config.offers.find((o) => o.id === targetId);
    if (found) return found;
    return config.offers[0];
  }
  return {
    id: config.id,
    title: config.title,
    description: config.description,
    discountType: config.discountType,
    couponCode: config.couponCode,
    startDate: config.startDate,
    endDate: config.endDate,
    enabled: config.enabled,
  };
}

export function getDiscountPercent(priceInr: number, mrpInr: number): number {
  if (!Number.isFinite(mrpInr) || mrpInr <= 0 || priceInr >= mrpInr) {
    return 0;
  }
  return Math.round(((mrpInr - priceInr) / mrpInr) * 100);
}
