# Daily Brew Architecture Overview

## Three Independent Modules in One Clean App

1. **Part A — Storefront Product Page & Offer Banner**
   - Data lives in `/products/*.json` and `/products/offer.json`.
   - Backend serves product and offer JSON via `/api/part-a/*`.
   - Frontend renders any product using one reusable React template (`/src/pages/PartAPage.tsx`).

2. **Part B — Brew Buddy AI (Mandatory)**
   - Knowledge base lives in `/kb/*.json` (5 original records `kb-001`–`kb-005` plus 13 fictional demo records).
   - Original Python starter code is preserved verbatim in `/reference/baseline.py`.
   - Faithful TypeScript baseline port lives in `/server/ai/baseline.ts`, sending the complete KB on every call via `@google/genai` with zero retrieval.
   - Evaluation questions live in `/eval/` and measured runs save to `/results/`.

3. **Part C — Support Order Tracking Tool**
   - Raw datasets live in `/data/orders.csv` and `/data/tickets.csv`.
   - Parsing, generation, and SQLite indexing live in `/orders/*` and `/server/sqlite.ts`.
   - Support dashboard UI lives in `/src/pages/PartCPage.tsx`.
