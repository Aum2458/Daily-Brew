import React, { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  DEFAULT_OFFER_TIMEZONE,
  getOfferStatus,
} from "../../products/offerUtils.ts";
import type { OfferDiscountType, PromotionalOffer } from "../../products/types.ts";

interface OfferBannerProps {
  offer: PromotionalOffer | null;
  timeZone?: string;
  /**
   * Optional date override for testing or previewing upcoming/active/expired states.
   * When omitted, the banner automatically tracks the live current date and re-evaluates every minute.
   */
  currentDate?: string | Date;
}

function getDiscountTypeLabel(type: OfferDiscountType): string {
  switch (type) {
    case "percentage":
      return "Percentage Discount";
    case "bogo":
      return "Buy 2 Get 1";
    case "flat":
      return "Flat Discount";
  }
}

/**
 * Config-driven Daily Brew Promotional Offer Banner.
 *
 * - Reads all copy, discount type, coupon code, and start/end dates from JSON config (zero hardcoded dates).
 * - Shows strictly when status === "active" in the configured timezone (Asia/Kolkata by default).
 * - Automatically hides (returns null) before startDate (upcoming), after endDate (expired), or when disabled.
 * - When using live time (no currentDate override), automatically re-evaluates every 60 seconds.
 */
export function OfferBanner({
  offer,
  timeZone = DEFAULT_OFFER_TIMEZONE,
  currentDate,
}: OfferBannerProps) {
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (currentDate !== undefined) {
      return;
    }
    const timer = setInterval(() => {
      setLiveNow(new Date());
    }, 60_000);
    return () => clearInterval(timer);
  }, [currentDate]);

  const evaluationDate = currentDate ?? liveNow;
  const status = getOfferStatus(offer, evaluationDate, timeZone);

  if (!offer || status !== "active") {
    return null;
  }

  const handleCopyCode = async () => {
    if (!offer.couponCode) return;
    try {
      await navigator.clipboard.writeText(offer.couponCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Active promotional offer"
      data-offer-id={offer.id}
      data-discount-type={offer.discountType}
      className="bg-[#3b2314] text-[#faf6ef] border-b border-[#52321e] px-4 py-3 text-xs"
    >
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-white">{offer.title}</span>
            <span className="text-stone-500" aria-hidden="true">
              ·
            </span>
            <span className="text-stone-300">{getDiscountTypeLabel(offer.discountType)}</span>
            <span className="text-stone-500 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-[11px] text-stone-400 tabular-nums whitespace-nowrap">
              {offer.startDate} to {offer.endDate} ({timeZone === "Asia/Kolkata" ? "IST" : timeZone})
            </span>
          </div>
          <p className="text-stone-300 leading-snug">{offer.description}</p>
        </div>

        {offer.couponCode && (
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-stone-700 hover:border-stone-500 text-stone-100 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied {offer.couponCode}
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-stone-400" />
                Code: {offer.couponCode}
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
