# Part C Data Generation & Shipment Age Approximation

## Reproducible Fictional Dataset
- **Generator script:** `orders/generateData.ts` (`npm run generate:orders`)
- **Fixed random seed:** `20261126` (Mulberry32 PRNG — produces byte-for-byte identical CSV output on every run)
- **Configurable reference date:** `2026-11-28T12:00:00` (can be overridden in code/tests via `{ referenceDate }`)
- **Preserved starter records:**
  - `data/orders.csv`: Preserves all 4 original orders (`DB10231`, `DB10232`, `DB10233`, `DB10234`) verbatim + generates 1,000 additional fictional orders (`DB10235`–`DB11234`) = **1,004 total rows**.
  - `data/tickets.csv`: Preserves both original tickets (`T501`, `T502`) verbatim + generates 28 additional fictional tickets (`T503`–`T530`) = **30 total rows**.
- **Fictional data hygiene:** All generated customer names, synthetic mobile numbers (`9876510000`–`9876599999`), AWBs, and ticket messages are strictly fictional.

## Important: `created_at` Approximation for Shipment Age
The assignment's `orders.csv` schema contains `created_at` but **does not include a separate `shipped_at` timestamp column**.

To detect *"orders shipped more than 7 days ago and still not delivered"* without altering the required CSV schema:
- `orders/delayDetector.ts` approximates shipment age as `(referenceDate - created_at) > 7 days` for orders where `status === "shipped"`.
- In a production database, a dedicated `shipped_at` timestamp (set when courier pickup/handover occurs) would be added so packing delays and transit delays are tracked separately.
