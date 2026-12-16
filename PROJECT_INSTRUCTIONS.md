# PROJECT_INSTRUCTIONS.md — Daily Brew Engineering Conventions & Setup

This document defines the architecture, coding standards, data rules, and verification workflow for the Daily Brew web application.

## 1. Module Boundaries

Keep business logic cleanly separated by assignment part:
- **Part A (`/products`, `OfferBanner.tsx`, `ProductPageTemplate.tsx`, `PartAPage.tsx`):**
  - Never hardcode product titles, prices, ingredients, benefits, FAQs, or reviews inside React JSX.
  - Never hardcode promotional offer dates inside `OfferBanner.tsx`. All offer data lives in `/products/offer.json` and is evaluated using inclusive calendar-day boundaries in `Asia/Kolkata` (IST).
  - Clearly label sample customer reviews as fictional demonstration content (`fictional: true` + `reviewsDisclaimer`).
- **Part B (`/kb`, `/ai`, `/eval`, `/results`, `/baseline.py`, `BrewBuddyChat.tsx`, `EvalDashboard.tsx`, `PartBPage.tsx`):**
  - Preserve `/baseline.py` and original KB records `kb-001` through `kb-005` verbatim.
  - Mark any extra demonstration KB records (`kb-006`–`kb-018`) with `"source": "fictional-demo"` and `"fictional": true`.
  - Keep all Gemini API calls (`@google/genai`) strictly server-side in `/ai` and `/server/routes.ts`. Never expose `GEMINI_API_KEY` to browser code or UI.
  - Always evaluate Baseline and Improved on the exact same provider, model, and 15-question set (`eval/questions.txt`), using real usage metadata.
- **Part C (`/orders`, `/data`, `/server/sqlite.ts`, `OrderLookupPanel.tsx`, `OpenTicketsWorkspace.tsx`, `PartCPage.tsx`):**
  - Preserve all 4 starter orders (`DB10231`–`DB10234`) and both starter tickets (`T501`–`T502`) verbatim in `/data/orders.csv` and `/data/tickets.csv`.
  - Retain CSV files untouched as source-of-truth demonstration data; sync them into local SQLite (`data/dailybrew.sqlite`) on startup with B-tree indexes on `customer_phone`, `order_id`, and `awb`.
  - Use parameterized prepared statements (`?` placeholders) for every SQLite query—never string concatenation.
  - Persist edited ticket replies as `draft_only` in `ticket_reply_drafts`; never mark replies as sent or pretend outbound messages were dispatched.
  - Explicitly document that delayed-shipment age (`status = 'shipped'` and age > 7 days) uses `created_at` against a configurable reference date because `orders.csv` has no `shipped_at` column.

## 2. Security & Quality Rules

- **Secrets:** Store `GEMINI_API_KEY` only in `.env` (gitignored) and document placeholders in `.env.example`.
- **Input Validation:** Validate all query parameters, slugs, ticket IDs, dates, and body lengths in `server/routes.ts`.
- **Safe Rendering:** Use standard React JSX text interpolation everywhere; prohibit `dangerouslySetInnerHTML`.
- **UI Standards:** Deep navy (`#132238`), coffee brown (`#3b2314`), cream (`#faf6ef`), and caramel (`#b86b2b`) palette; `Fraunces` display + `DM Sans` body + `JetBrains Mono` (`tabular-nums`) for numbers; zero decorative non-working buttons; explicit loading, empty, and error states.

## 3. Standard Development & Verification Commands

```bash
npm install              # Install dependencies
npm run dev              # Start Express + Vite dev server on http://localhost:3000
npm test                 # Run all 43 automated tests
npm run lint             # Run TypeScript type check (tsc --noEmit)
npm run build            # Run Vite production build
npm run generate:orders  # Regenerate Part C CSVs reproducibly (seed 20261126)
npm run eval:part-b      # Run live 15-question Gemini benchmark
```
