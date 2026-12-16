# Daily Brew — Storefront, Brew Buddy AI & Order Support

A full-stack React, TypeScript, and Node.js application built for the **Daily Brew** Associate Software Engineer / Tech Intern take-home assignment, connecting **Part A (Product Pages & Offer Banner)**, **Part B (Brew Buddy AI — Mandatory)**, and **Part C (Order Tracking & Support Tool)** into one cohesive web workspace.

---

## 1. Problem Statement

Daily Brew is a fictional D2C coffee brand selling cold brew, coffee beans, and instant coffee online. The engineering team needs three practical systems that work together cleanly:

1. **Part A — Storefront Scalability:** Product pages should be driven by JSON files rather than duplicated HTML/JSX, paired with a promotional offer banner that turns itself on and off automatically by date.
2. **Part B (Mandatory) — AI Cost & Quality Control:** The starter Brew Buddy assistant sends the entire knowledge base on every prompt, making it slow and costly. We must cut token usage and INR cost per 1,000 questions without sacrificing safety or answer accuracy—and prove it with measured numbers.
3. **Part C — Internal Order Support Efficiency:** Support agents spend hours answering *"Where is my order?"* messages. They need fast indexed lookup by phone, order ID, or AWB, open-ticket triage paired with each customer's latest order, editable status-based reply drafts, and proactive flags for delayed shipments (>7 days) and multi-open-ticket customers.

---

## 2. Features Across All Three Parts

### Connected Navigation & Home Dashboard
- **Home Dashboard (`OverviewPage.tsx`):** Displays real live metrics fetched from the Express API (product count, live offer banner status, measured Brew Buddy cost savings, indexed order count, open ticket count, delayed shipment count), featured JSON product cards, and direct links to all 9 modules.
- **Zero Fake Statistics & Zero Dead Buttons:** Every stat comes from live backend responses or saved benchmark artifacts, and every button triggers a working workflow with loading, empty, and error states.

### Part A — Product Listing, Shared Detail Template & Offer Banner
- **Two Separate JSON Products:** `/products/classic-cold-brew.json` (Daily Brew Classic Cold Brew, 200 ml × 6 pack, ₹540 / MRP ₹600) and `/products/hazelnut-cold-brew.json` (Daily Brew Hazelnut Cold Brew, 200 ml × 6 pack, ₹570 / MRP ₹630).
- **One Shared React Template (`ProductPageTemplate.tsx`):** Zero hardcoded product copy in JSX. Renders title, pricing, savings, 3 benefits, ingredients, how to serve, 4 interactive FAQs, quantity stepper + demo bag feedback, and clearly labeled fictional sample reviews.
- **Mobile-First at 375 px:** Uses CSS container queries (`@container`) and responsive layouts with 44 px+ mobile touch targets, plus an interactive **375 px Preview** toggle right on the storefront page.
- **Config-Driven Offer Banner (`/products/offer.json` + `OfferBanner.tsx`):** Supports both demonstration offers (*Flat 15% off with code BREW15* and *Buy 2 get 1 free*) with `title`, `description`, `discountType`, `couponCode`, `startDate`, and `endDate`. Automatically hides before `startDate` (upcoming), shows during `[startDate, endDate]` (active), and hides after `endDate` (expired) using inclusive calendar-day boundaries in **`Asia/Kolkata` (IST, UTC+05:30)**.

### Part B (Mandatory) — Brew Buddy AI Assistant & Evaluation
- **Knowledge Base (`/kb`):** Preserves all 5 original assignment records verbatim (`kb-001` through `kb-005`) plus 13 clearly marked fictional demo records (`kb-006` through `kb-018`) with automated JSON & schema validation (`ai/kbValidator.ts`).
- **Preserved Starter Baseline:** Original Python starter kept verbatim in `/baseline.py` (and `/reference/baseline.py`), mirrored in TypeScript (`ai/baseline.ts`) so both Baseline and Improved run on the exact same provider & model (`Google Gemini API` · `gemini-3.5-flash-lite`).
- **Improved Pipeline (`ai/optimized.ts`):**
  1. **Skip-LLM Rule:** Detects order-status queries (including angry/Hinglish phrasings) and returns a grounded 0-token support handover immediately.
  2. **Normalized Response Cache:** Collapses case/punctuation differences to serve repeated questions at 0 tokens.
  3. **Top-3 Hinglish-Aware Keyword Retrieval (`ai/retrieval.ts`):** Sends only the 3 most relevant KB entries instead of all 18.
  4. **Flash-Lite Model Routing:** Routes queries cleanly through `gemini-3.5-flash-lite` on the server via `@google/genai` Interactions API.
- **15-Question Evaluation Suite (`/eval`):** Exactly 15 questions covering Medical (2), Off-Topic (1), Angry Customer (1), Hinglish (2), Out-of-KB (1), Brewing (2), Storage (2), Caffeine (1), Product (1), and Orders (2), with `eval/expected.md` and `eval/manual_evaluation.md`.

### Part C — Order Tracking & Support Tool
- **Reproducible Dataset (`orders/generateData.ts`):** Preserves all 4 original orders (`DB10231`–`DB10234`) and both original tickets (`T501`–`T502`) verbatim, adding 1,000 fictional Indian orders (1,004 total) and 28 fictional tickets (30 total) with fixed seed `20261126`.
- **SQLite Indexed Search (`orders/orderStore.ts`):** Uses Node.js native `node:sqlite` (`DatabaseSync`) with parameterized prepared statements and B-tree indexes on `customer_phone`, `order_id`, and `awb`, while retaining `data/orders.csv` and `data/tickets.csv` untouched on disk.
- **Search by Phone, Order ID, or AWB:** Resolves the customer and returns **all of that customer's orders sorted newest first**.
- **Open Support Tickets & Editable Draft Replies:** Pairs every open ticket with that customer's latest order, displays current order status, generates tailored replies for `packed`, `shipped` (normal + delayed >7d variant), `delivered`, and `returned`, and saves edits in SQLite as **`draft_only`** (never pretending a WhatsApp/email reply was sent).
- **Proactive Flags:** Highlights orders shipped >7 days ago and still undelivered (using `created_at` relative to a configurable reference date, explicitly documented because `orders.csv` has no `shipped_at` column) and customers with >1 open support ticket.

---

## 3. Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide icons (`lucide-react`), Vite 8
- **Backend:** Node.js v22, Express 4 (`server.ts` + `server/routes.ts`)
- **AI SDK:** `@google/genai` (server-side only; Interactions API)
- **Database:** Native Node.js SQLite (`node:sqlite` `DatabaseSync`) synced from CSV + persistent `ticket_reply_drafts` table
- **Data Formats:** JSON (`/products`, `/kb`, `/results`), CSV (`/data/orders.csv`, `/data/tickets.csv`)
- **Testing & Type Checking:** Node.js built-in test runner via `tsx --test`, TypeScript `tsc --noEmit`

---

## 4. Architecture & Folder Structure

```text
.
├── server.ts                  # Express + Vite dev/production entrypoint (port 3000)
├── baseline.py                # Runnable Python baseline connected to Gemini (google-genai SDK + HTTPS fallback)
├── requirements.txt           # Python SDK dependency (google-genai>=1.0.0)
├── package-lock.json          # Reproducible npm lockfile (generated cleanly via npm install)
├── reference/baseline.py      # Untouched original assignment Python starter preserved verbatim
├── .env.example               # Environment variable template (placeholders only; no secrets)
├── AGENTS.md                  # AI coding instructions and guardrails
├── PROJECT_INSTRUCTIONS.md    # Project conventions, data rules, and setup guide
├── AI_NOTES.md                # Genuine AI mistakes caught + human architectural decision
├── QA_REPORT.md               # Independent QA verification report with real evidence
├── FINAL_SUBMISSION_CHECKLIST.md # Full PDF audit, 5-min demo script, 20 interview Q&As
├── FINAL_AUDIT_REPORT.md      # Technical audit matrix with live verified test & eval metrics
├── server/
│   ├── routes.ts              # All /api/part-a/*, /api/part-b/*, /api/part-c/* routes
│   └── sqlite.ts              # node:sqlite runtime check
├── src/
│   ├── App.tsx                # Connected single-page shell across all 9 views
│   ├── index.css              # Deep navy, coffee brown, cream & caramel theme tokens
│   ├── components/            # Navbar, OfferBanner, ProductPageTemplate, BrewBuddyChat,
│   │                          # EvalDashboard, OrderLookupPanel, OpenTicketsWorkspace
│   └── pages/                 # OverviewPage, PartAPage, PartBPage, PartCPage
├── products/
│   ├── classic-cold-brew.json # Product 1 JSON (₹540 / MRP ₹600)
│   ├── hazelnut-cold-brew.json# Product 2 JSON (₹570 / MRP ₹630)
│   ├── offer.json             # Offer banner config (BREW15 + Buy 2 Get 1 Free + IST rule)
│   ├── offerUtils.ts          # Browser-safe IST timezone boundary & offer evaluation helpers
│   ├── loader.ts              # Server-side JSON loader & schema validator (re-exports offerUtils)
│   └── types.ts               # Shared Part A TypeScript interfaces
├── kb/                        # kb-001..kb-005 (original) + kb-006..kb-018 (fictional demo)
├── ai/                        # geminiClient, pricing, retrieval, baseline, optimized,
│                              # evaluator, kbLoader, kbValidator, evalValidator, runEval
├── eval/                      # questions.txt (15), expected.md, manual_evaluation.md
├── results/                   # results_baseline.json, results_improved.json, results_summary.json
├── orders/                    # csvParser, csvValidator, delayDetector, generateData,
│                              # replyTemplates, orderStore (SQLite + B-tree indexes)
├── data/                      # orders.csv (1,004 rows), tickets.csv (30 rows)
├── tests/                     # 10 automated test suites (51 tests total via `npm test`)
├── documentation/             # Architecture notes, checklist, Part C data spec
└── ai-logs/                   # Instructions & storage for real AI coding session transcripts
```

---

## 5. Installation & Run Instructions (Under 5 Minutes)

```bash
# 1. Install dependencies
npm install

# 2. Create environment file (do not commit .env)
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY

# 3. Start the full-stack server on http://localhost:3000
npm run dev
```

### Useful Scripts

```bash
npm test                 # Run all 51 automated tests across Parts A, B, and C
npm run lint             # TypeScript strict type-check (tsc --noEmit)
npm run build            # Production Vite frontend build
npm run generate:orders  # Regenerate data/orders.csv & data/tickets.csv deterministically
npm run eval:part-b      # Re-run the live 15-question Gemini benchmark (Baseline vs Improved)
python3 baseline.py --question "How do I make cold brew at home using Daily Brew coffee?"
```

---

## 6. Part A: Product JSON & Offer Configuration Guide

### How Product JSONs Drive the Shared Template
- Each product lives in its own JSON file under `/products/*.json` (`classic-cold-brew.json`, `hazelnut-cold-brew.json`).
- Adding a third product (for example, `/products/vanilla-cold-brew.json`) automatically adds it to `/api/part-a/products`, the Home Dashboard cards, the Product Listing page, and the shared `ProductPageTemplate` with **zero changes to React JSX**.

### How Daily Brew Changes an Offer Without Touching Code
Open `/products/offer.json`:
- **Switch between existing offers:** Change `"activeOfferId"` from `"brew15-winter"` (*Flat 15% off with code BREW15*) to `"buy2-get1-free"` (*Buy 2 get 1 free*).
- **Schedule a new promotion:** Update `title`, `description`, `discountType` (`"percentage"`, `"bogo"`, or `"flat"`), `couponCode`, `startDate` (`"YYYY-MM-DD"`), and `endDate` (`"YYYY-MM-DD"`).
- **Emergency stop:** Set `"enabled": false` to hide the banner immediately regardless of date.
- **Timezone & Date-Boundary Rule:** All dates are evaluated in **`Asia/Kolkata` (IST, UTC+05:30)** using inclusive calendar-day boundaries: active from `00:00:00 IST` on `startDate` through `23:59:59 IST` on `endDate`; hidden strictly before `startDate` (`upcoming`) and strictly after `endDate` (`expired`).

### Bonus — Safe Live Release Plan (Part A)
1. **Preview environment:** Open a pull request that deploys an isolated staging/preview URL with the updated `/products/*.json` or `/products/offer.json`.
2. **Automated & visual verification:** Run `npm test` (validates JSON schemas, both products rendering in the shared template, and upcoming/active/expired IST banner dates), `npm run lint`, and inspect the **375 px mobile layout** plus cart feedback in preview.
3. **Instant rollback if anything breaks:** If an offer banner shows wrong copy or dates, set `"enabled": false` in `offer.json` (or `git revert` the single JSON/PR commit) and redeploy—keeping code and promotion config decoupled makes rollback a 30-second one-line change.

---

## 7. Part B: Brew Buddy Architecture & Measured Benchmark Results

Both versions were evaluated on the exact same **15 questions** (`eval/questions.txt`) using the **exact same provider and model** (`Google Gemini API` · `gemini-3.5-flash-lite`), measuring real `interaction.usage` metadata (`total_input_tokens`, `total_output_tokens`, `total_thought_tokens`).

| Version | Avg input tokens | Avg output tokens | Est. cost per 1,000 questions (₹) | Avg latency (s) | Good answers (out of 15) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Baseline** | 2,030 | 42 | ₹18.69 | 8.47 | **15 / 15** |
| **Mine (Improved)** | 242 | 31 | ₹3.12 | 1.63 | **15 / 15** |

### Cost Formula & Pricing Assumptions
- **Formula (USD per question):** `(input_tokens × input_price_per_million + output_tokens × output_price_per_million) / 1,000,000`
- **Cost per 1,000 questions (INR):** `avg_cost_per_question_usd × 1,000 × USD_TO_INR`
- **Pricing assumption (dated 2026-12-15):** `gemini-3.5-flash-lite` at **$0.10 / 1M input tokens** and **$0.40 / 1M output tokens**.
- **Exchange-rate assumption (dated 2026-12-15):** `1 USD = ₹85.00`.
- **Saved artifacts:** `results/results_baseline.json`, `results/results_improved.json`, `results/results_summary.json`, `eval/manual_evaluation.md`.

### Python Baseline & TypeScript Architecture
- **Untouched Original Starter (`/reference/baseline.py`):** Preserved verbatim with its original `NotImplementedError` stub.
- **Runnable Python Baseline (`/baseline.py` + `requirements.txt`):** Connected to Google Gemini (`gemini-3.5-flash-lite`), sending all 18 KB entries on every call. Uses the official **`google-genai`** Python SDK first (`from google import genai`), with a standard-library HTTPS (`urllib.request`) fallback when `google-genai` is not installed locally. Supports `--question "..."` for single-question verification without overwriting `results/results_baseline.json`.
- **Live 1-Question Python vs TypeScript Check (`"How do I make cold brew at home using Daily Brew coffee?"` on `gemini-3.5-flash-lite`):**
  - **Python Baseline (`baseline.py`):** 2,031 input tokens · 56 output tokens · 4.31 s latency
  - **TypeScript Baseline (`ai/baseline.ts`):** 2,029 input tokens · 44 output tokens · 3.57 s latency
  - **TypeScript Improved (`ai/optimized.ts`):** 278 input tokens (**-86.3%** vs baseline) · 41 output tokens · 0.73 s latency (retrieved `kb-002`, `kb-006`, `kb-015`)
- **Did Retrieval Reduce Cost & Keep Answer Quality?**
  - **Cost & speed (15-question suite):** Average input tokens dropped **88.1%** (`2,030 → 242`), estimated cost per 1,000 questions dropped **83.3%** (`₹18.69 → ₹3.12`), and average latency dropped **80.8%** (`8.47s → 1.63s`).
  - **Quality parity achieved after fixing a real retrieval miss:** In the initial live run, Improved scored **14/15** because Q14 (*"How long does shipping and delivery usually take?"*) did not stem `"shipping"` to `"ship"`, pushing `kb-004` (`topic: "orders"`) into 4th place behind `kb-015`, `kb-016`, and `kb-018`. Adding lightweight deterministic English stemming (`shipping → ship`, `takes → take`, `delivery → deliver`) and shipping-timeline synonyms in `ai/retrieval.ts` moved `kb-004` to rank #1 on Q14. Re-running the live 15-question Gemini benchmark and manually re-grading all 15 answers brought Improved to **15/15 Good** while keeping the 88.1% input-token reduction.

### Bonus — Expanding Daily Brew to Dubai (Multi-Country Without Copy-Pasting)
Instead of duplicating prompts, code, or the whole `/kb` folder for Dubai:
- Add a **`region` / `locale` config file** (e.g., `config/regions.json`) with per-country overrides (`IN`: `INR`, `Asia/Kolkata`, `3–7 business days`; `AE`: `AED`, `Asia/Dubai`, `1–3 business days`, supported languages `["en", "ar"]`).
- Tag each KB entry with `"regions": ["global"]` or `"regions": ["IN"]` / `["AE"]`. Shared facts (brewing ratio, cold storage 2–6°C, caffeine, medical safety) stay `"global"` once; only regional delivery, pricing, and offers get country-specific records.
- Filter retrieval by `region` first, pass `preferred_language` (`en` or `ar`) to the system prompt (or translate retrieved global facts on the fly), and keep one shared codebase, retriever, and evaluation harness.

---

## 8. Part C: Order Search, Database Indexing & 100,000-Order Scaling

### Search Process & SQLite Schema
- On startup, `orders/orderStore.ts` syncs `data/orders.csv` (1,004 rows) and `data/tickets.csv` (30 rows) into a local SQLite database (`data/dailybrew.sqlite`) inside a transaction, keeping the CSV files intact on disk for demonstration.
- Every query uses **parameterized prepared statements** (`?` placeholders) — verified against SQL injection payloads in automated tests.
- Searching by **Phone**, **Order ID**, or **AWB** resolves the customer's phone number via an indexed lookup and returns **all orders for that customer sorted newest first** (`created_at DESC, order_id DESC`).
- Employee-edited replies for open tickets are saved in `ticket_reply_drafts` with `deliveryState: "draft_only"` — the tool never pretends messages were dispatched to WhatsApp or email.

### Verified SQLite Indexes (`EXPLAIN QUERY PLAN`)
- `order_id TEXT PRIMARY KEY` → `SEARCH orders USING INDEX sqlite_autoindex_orders_1 (order_id=?)`
- `idx_orders_customer_phone_created ON orders(customer_phone, created_at DESC, order_id DESC)` → `SEARCH orders USING INDEX idx_orders_customer_phone_created (customer_phone=?)`
- `idx_orders_awb ON orders(awb)` → `SEARCH orders USING INDEX idx_orders_awb (awb=?)`
- `idx_orders_status_created ON orders(status, created_at)` and `idx_tickets_customer_phone_status ON tickets(customer_phone, status)` speed up delayed-shipment and multi-open-ticket flag checks.

### Scaling to 1 Lakh (100,000) Orders
- Scanning a CSV linearly is **`O(N)`** and degrades linearly as order volume grows.
- With SQLite B-tree indexes, phone, order ID, and AWB lookups run in **`O(log N)`** (~17 tree comparisons at 100,000 rows, sub-millisecond). Because `idx_orders_customer_phone_created` is a composite index including `created_at DESC`, SQLite returns a customer's order history already sorted newest-first without an extra sort pass.
- Beyond 100k–1M+ orders with heavy concurrent writes from multiple servers, migrate the exact same schema and B-tree indexes to PostgreSQL and apply keyset pagination on list endpoints (WAL mode is already enabled via `PRAGMA journal_mode = WAL`).

### Documented Shipment-Age Approximation
Because the assignment's `orders.csv` schema does not include a separate `shipped_at` column, delayed shipment detection (`status = 'shipped'` and age > 7 days) is explicitly approximated using `created_at` relative to a configurable reference date (`2026-11-28T12:00:00` by default).

---

## 9. Testing Instructions

```bash
# Run all 51 automated tests across Parts A, B, and C
npm test

# TypeScript static type check
npm run lint

# Production build check
npm run build

# Live single-question Python baseline test (does not overwrite results_baseline.json)
python3 baseline.py --question "How do I make cold brew at home using Daily Brew coffee?"
```

Test coverage spans 10 files in `/tests`:
- `partAProducts.test.ts` — Both JSON product files, shared `ProductPageTemplate` SSR rendering with zero cross-contamination, OfferBanner upcoming/active/expired & exact IST midnight boundaries.
- `kb.test.ts` — KB loader, original 5 records preservation, invalid JSON / missing ID / duplicate ID / empty field detection.
- `evalSet.test.ts` — Exact 15-question count, all required categories, manual evaluation sheet structure.
- `brewBuddy.test.ts` — Stemmed top-3 retrieval (including Q14 `kb-004` regression check), Skip-LLM order handover, angry-customer empathy, cache normalization, pricing formula.
- `baseline.test.ts` — Verbatim Python starter preservation in `reference/baseline.py`, runnable `baseline.py` Gemini + full-KB validation, and TypeScript baseline checks.
- `ordersData.test.ts` — Fixed-seed reproducibility, CSV header/status/ID/row-count validation, configurable reference date delay boundary.
- `orderTrackingTool.test.ts` — SQLite B-tree index `EXPLAIN QUERY PLAN` proof, phone/order ID/AWB search, newest-first order history, SQL injection defense, open tickets latest order, all 4 status reply templates, draft-only persistence, all 66 delayed shipments + filtering, both flags.
- `clientBundleSafety.test.ts` — Static guard ensuring `/src` never imports `node:*` or server-only modules at runtime, never references `GEMINI_API_KEY`, and uses no raw HTML injection.
- `apiRoutes.test.ts` — Live Express HTTP integration suite testing `/api/health`, `/api/part-a/*`, `/api/part-b/*`, `/api/part-c/*`, validation, SQL injection rejection, all 66 delayed orders (`?q=`/`?limit=`), and ticket draft CRUD.
- `setup.test.ts` — Starter artifact sanity checks and `node:sqlite` runtime availability.

---

## 10. Known Limitations & What I Would Improve With Another Week

### Current Limitations
1. **Approximated shipment age:** Without a `shipped_at` column in `orders.csv`, delay detection approximates transit age from `created_at`.
2. **Draft-only support replies & demo storefront bag:** Support replies are saved locally in SQLite (not integrated with WhatsApp/SMTP APIs), and the storefront bag is a preview-only state without payment checkout.
3. **Lexical retrieval ceiling for unseen synonyms:** While stemming + Hinglish synonyms achieve 15/15 on the evaluation set, highly unusual slang or Hindi Devanagari script queries would still benefit from hybrid semantic embeddings.
4. **Manual AI session log export & visual browser verification:** Google AI Studio Build does not automatically write chat transcripts into `/ai-logs/`, and headless screenshot E2E checks are not included in `npm test`; the candidate should visually confirm 375 px layout in DevTools and export real logs into `/ai-logs/` before pushing to GitHub.

### What I Would Build With Another Week
1. **Hybrid BM25 + semantic embeddings for Brew Buddy:** Combine the zero-latency stemmed local retriever with lightweight multilingual embeddings (`gemini-embedding-2`) for unseen Hinglish/Devanagari phrasing while maintaining <300 avg input tokens.
2. **Add `shipped_at` tracking events table:** Track real `packed_at`, `shipped_at`, and courier scan webhooks so delayed-shipment flags measure exact carrier transit hours rather than `created_at`.
3. **Real browser E2E & visual regression tests:** Add Playwright tests verifying actual 375 px mobile screenshots, FAQ accordion clicks, draft save reload persistence, and zero horizontal overflow across Chromium/WebKit.
4. **Role-based authentication & audit trail for Part C:** Protect `/api/part-c/*` behind support-agent authentication and log who edited each reply draft.
5. **Multi-country Dubai launch support:** Implement the `config/regions.json` + regional KB filter + Arabic/English prompt support outlined in Section 7.
