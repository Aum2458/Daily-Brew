import type { OrderRecord } from "./types.ts";

/**
 * Default deterministic reference date used for dataset generation and automated tests.
 * Set to 2026-11-28T12:00:00 (2 days after starter tickets T501/T502 on 2026-11-26)
 * so starter order DB10231 (created 2026-11-20, status=shipped) is 8 days old (> 7 days).
 */
export const DEFAULT_REFERENCE_DATE = "2026-11-28T12:00:00";

/**
 * Explicit documentation of the created_at approximation required by the assignment.
 */
export const SHIPMENT_AGE_APPROXIMATION_NOTE =
  "Approximation note: The supplied orders.csv schema does not include a separate shipped_at timestamp. " +
  "Therefore, shipment age is approximated using created_at relative to the configurable reference date " +
  "(flagging orders where status === 'shipped' and age > 7 days).";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function getOrderAgeDays(
  createdAtIso: string,
  referenceDate: string | Date = DEFAULT_REFERENCE_DATE
): number {
  const createdMs = new Date(createdAtIso).getTime();
  const refMs =
    referenceDate instanceof Date ? referenceDate.getTime() : new Date(referenceDate).getTime();

  if (Number.isNaN(createdMs) || Number.isNaN(refMs)) {
    return 0;
  }

  return Number(((refMs - createdMs) / MS_PER_DAY).toFixed(2));
}

/**
 * Flags orders that are still in "shipped" status (not delivered/returned/packed)
 * and older than `thresholdDays` (default: 7 days) relative to `referenceDate`.
 *
 * Uses `created_at` as an approximation for shipment date because the assignment's
 * orders.csv schema has no separate `shipped_at` column.
 */
export function isDelayedShipment(
  order: Pick<OrderRecord, "status" | "created_at">,
  referenceDate: string | Date = DEFAULT_REFERENCE_DATE,
  thresholdDays = 7
): boolean {
  if (order.status !== "shipped") {
    return false;
  }
  return getOrderAgeDays(order.created_at, referenceDate) > thresholdDays;
}
