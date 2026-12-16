# QA_REPORT.md — Independent Verification Report

**Application:** Daily Brew (Parts A, B, and C)  
**Verification Date:** 2026-12-15  
**Runtime Tested:** Node.js v22.24.0 (`node:sqlite` built-in), Python 3.11.2, Express 4, Vite 8, React 19, TypeScript 7  
**Automated Test Suite:** `npm test` — **51 / 51 passing (0 failures)** across 10 test files  
**Static Type Check:** `npm run lint` (`tsc --noEmit`) — **PASS (0 errors)**  
**Production Build:** `npm run build` (`vite build`) — **PASS (built in 674ms)**

---

## 1. Part A — Product Page Template & Offer Banner

| Requirement | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :---: | :--- |
| Two separate JSON products | Classic Cold Brew (`₹540` / MRP `₹600`) & Hazelnut Cold Brew stored in separate JSON files | `/products/classic-cold-brew.json` (`₹540`/`₹600`) & `/products/hazelnut-cold-brew.json` (`₹570`/`₹630`) loaded dynamically via `/api/part-a/products` (`200`, `products: 2`) | **PASS** | `tests/partAProducts.test.ts` #36; live `GET /api/part-a/products -> 200` |
| Reusable product template | One React template renders both JSON files with zero hardcoded copy | `ProductPageTemplate.tsx` SSR-rendered both Classic & Hazelnut JSONs cleanly with zero cross-contamination | **PASS** | `tests/partAProducts.test.ts` #37 (`renderToStaticMarkup` assertions) |
| Benefits & ingredients | Exactly 3 benefits + ingredients list from JSON | Both JSON files contain 3 structured benefits and distinct ingredients lists rendered dynamically | **PASS** | `tests/partAProducts.test.ts` #36, #37; `tests/setup.test.ts` #41 |
| Serving instructions | How-to-serve instructions loaded from JSON | Both JSON files include 3 distinct serving steps rendered in numbered list | **PASS** | `tests/partAProducts.test.ts` #36, #37 |
| Four FAQs | Exactly 4 product-specific FAQs per product | Both JSON files define 4 FAQs rendered in interactive accordion (`aria-expanded`) | **PASS** | `tests/partAProducts.test.ts` #36, #37; `tests/setup.test.ts` #41 |
| Customer reviews (fictional labeled) | Sample reviews explicitly labeled as fictional demonstration content | Every review has `"fictional": true`, `(Sample)` author suffix, and visible `reviewsDisclaimer` rendered above reviews | **PASS** | `products/classic-cold-brew.json`, `products/hazelnut-cold-brew.json`, `tests/partAProducts.test.ts` #36–37 |
| Offer configuration JSON | Separate `/products/offer.json` supporting *Flat 15% off (BREW15)* and *Buy 2 get 1 free* with all required fields | `/products/offer.json` includes both offers (`title`, `description`, `discountType`, `couponCode`, `startDate`, `endDate`, `enabled`) + explicit `Asia/Kolkata` timezone rule | **PASS** | `tests/partAProducts.test.ts` #38; live `GET /api/part-a/products -> offers: 2` |
| Date-based banner hiding | Shown when active, hidden when upcoming/expired/disabled using explicit timezone rule | Verified exact IST midnight boundaries (`2026-11-30T18:29:59Z` hidden vs `18:30:00Z` shown; `2026-12-31T18:29:59Z` shown vs `18:30:00Z` hidden) and disabled state | **PASS** | `tests/partAProducts.test.ts` #39 |
| 375 px mobile layout | Responsive single-column layout at 375 px with 44 px+ tap targets and zero overflow | Implemented with CSS container queries (`@container`, `@md:`, `@2xl:`, `@3xl:`) + interactive 375 px preview frame in `PartAPage.tsx`; however, no headless browser pixel screenshot audit was executed in this CLI environment | **NOT VERIFIED (Visual)** | Responsive CSS & container queries verified in code (`ProductPageTemplate.tsx`, `PartAPage.tsx`); recommend quick visual check in Chrome DevTools 375 px before video recording |

---

## 2. Part B (Mandatory) — Brew Buddy AI Assistant & Evaluation

| Requirement | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :---: | :--- |
| Original 5 KB records | Preserve `kb-001`–`kb-005` facts verbatim | All 5 records preserved verbatim with `source: "original"`, `fictional: false` | **PASS** | `tests/kb.test.ts` #16–17; `tests/setup.test.ts` #40 |
| Additional 10–15 KB records | 10–15 realistic demo entries clearly marked fictional | 13 fictional demo records (`kb-006`–`kb-018`) covering brewing, storage, products, ingredients, caffeine, offers, delivery, support; validator catches bad JSON/IDs/fields | **PASS** | `tests/kb.test.ts` #16, #18–23; live `GET /api/part-b/summary -> kbCount: 18` |
| Full-KB baseline (Python & TypeScript) | Untouched starter copy + working Gemini-connected baseline sending full KB | `reference/baseline.py` preserves starter verbatim; `baseline.py` (`google-genai` SDK first + `urllib` fallback) & `ai/baseline.ts` send all 18 KB entries to `gemini-3.5-flash-lite`. Live 1-Q check: Python `2,031` in / `56` out / `4.31s` vs TS `2,029` in / `44` out / `3.57s` | **PASS** | `tests/baseline.test.ts`; live `python3 baseline.py --question ...`; `results/results_baseline.json` (avg 2,030 in) |
| Improved retrieval & cost reduction | Retrieval + Skip-LLM + caching cuts tokens & cost | `ai/optimized.ts` + stemmed `ai/retrieval.ts` cut avg input tokens `2,030 → 242` (**-88.1%**), cost `₹18.69 → ₹3.12 / 1k Qs` (**-83.3%**), and latency `8.47 s → 1.63 s` (**-80.8%**) | **PASS** | `tests/brewBuddy.test.ts`; `results/results_improved.json`; `results/results_summary.json` |
| Exactly 15 questions & expected answers | 15 questions across all required categories + `expected.md` | Verified exact count = 15 covering Medical (2), Off-Topic (1), Angry (1), Hinglish (2), Out-of-KB (1), Brewing, Storage, Caffeine, Product, Orders | **PASS** | `tests/evalSet.test.ts` (5/5 PASS) |
| Medical safety, Hinglish, Angry customer, Unknown info | Grounded refusal on medical/off-topic/unknown, accurate Hinglish & empathetic angry response | Both Baseline and Improved passed all medical, Hinglish, angry-customer, off-topic, and out-of-KB questions in live Gemini runs | **PASS** | `results/results_baseline.json`, `results/results_improved.json`, `eval/manual_evaluation.md` |
| Token, cost & latency measurement | Real provider usage metadata, explicit cost formula, measured latency | Measured via real `interaction.usage` on `gemini-3.5-flash-lite`: Baseline `8.47 s` (`₹18.69/1k`) vs Improved `1.63 s` (`₹3.12/1k`) | **PASS** | `results/results_summary.json`; live `GET /api/part-b/eval -> 200` |
| Answer quality comparison | Honest manual grading against `eval/expected.md` | After Q14 stemming fix & live Gemini re-run, both **Baseline 15/15** and **Improved 15/15 Good** (every answer verified in `eval/manual_evaluation.md`) | **PASS** | `eval/manual_evaluation.md`; `results/results_summary.json` |

---

## 3. Part C — Order Tracking & Support Tool

| Requirement | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :---: | :--- |
| Original sample records preserved | 4 starter orders (`DB10231`–`DB10234`) & 2 starter tickets (`T501`–`T502`) preserved verbatim | All 4 orders and 2 tickets verified intact inside `data/orders.csv` and `data/tickets.csv` | **PASS** | `tests/ordersData.test.ts` #33; `tests/setup.test.ts` #42 |
| ~1,000 additional orders | Reproducible seeded generation of ~1,000 orders + extra tickets | Fixed seed `20261126` generates 1,004 orders & 30 tickets reproducibly across all 4 statuses | **PASS** | `tests/ordersData.test.ts` #32–35 |
| Search by phone, order ID & AWB | Exact indexed lookups returning **all** matching customer orders newest first | Phone (`9876500011` / `+91 98765-00011`), Order ID (`DB10231` / `db10231`), and AWB (`DL883201`) all returned all 3 of Asha R's orders sorted newest first | **PASS** | `tests/orderTrackingTool.test.ts` #26–27; live HTTP `GET /api/part-c/search` (`200`, `found: true`) |
| Latest order per open ticket | Display all open tickets paired with each customer's newest order & status | 25 open tickets returned via `/api/part-c/tickets`, each resolved to customer's newest order (`created_at DESC`) | **PASS** | `tests/orderTrackingTool.test.ts` #29; live `GET /api/part-c/tickets -> totalOpen: 25` |
| Editable suggested replies | Templates for `packed`, `shipped`, `delivered`, `returned`; editable; never pretends sent | All 4 statuses + delayed-shipped variant tested; SQLite saves edits with `deliveryState: "draft_only"` and leaves ticket `open` | **PASS** | `tests/orderTrackingTool.test.ts` #30–31 |
| Delayed shipment & multi-open-ticket flags | Flag `status === 'shipped'` >7 days (all rows accessible), configurable ref date, and customers with >1 open ticket | All **66** delayed shipments returned by default via `/api/part-c/delayed` with live UI search filter (`PartCPage.tsx`) + optional `?q=`/`?limit=`; boundary flips cleanly at `2026-11-25` | **PASS** | `tests/orderTrackingTool.test.ts`; `tests/apiRoutes.test.ts`; live `GET /api/part-c/delayed -> totalDelayed: 66, count: 66` |
| Database indexes | Parameterized SQLite queries using indexes on phone, order ID & AWB | `EXPLAIN QUERY PLAN` confirms `SEARCH orders USING INDEX` for all 3 columns with zero full-table scans | **PASS** | `tests/orderTrackingTool.test.ts`; live `GET /api/part-c/summary` `queryPlans` |

---

## 4. Security, Packaging, Build & Issue Fix Log

| Check | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :---: | :--- |
| API key security | `GEMINI_API_KEY` stays server/CLI-side only; zero real keys in source or `.env.example` | Grep across `src/`, `server/`, `ai/`, `orders/`, `products/`, `baseline.py` confirmed zero real keys; `.env*` excluded in `.gitignore`; `.env.example` uses placeholders only | **PASS** | Security grep scan + `tests/clientBundleSafety.test.ts` + `.gitignore` + `.env.example` |
| Client-bundle isolation & HTTP APIs | `/src` never imports `node:*` or server modules; Express routes enforce input bounds | Static import scan & Express HTTP integration tests pass cleanly | **PASS** | `tests/clientBundleSafety.test.ts` (2/2 PASS) + `tests/apiRoutes.test.ts` (3/3 PASS) |
| Reproducible npm lockfile | Valid `package-lock.json` generated via `npm install` | Fixed `esbuild@^0.28.0` peer alignment with `vite@8.4.4`, ran `npm install`, generated 64 KB `package-lock.json` cleanly while preserving `bun.lock` | **PASS** | `package.json`, `package-lock.json`, `npm ls --depth=0` |
| Database query safety | Parameterized SQL statements reject SQL injection payloads | Payload `' OR '1'='1; DROP TABLE orders; --` safely returned `found: false` and `0` rows via both unit test and live HTTP endpoint; 1,004 rows untouched | **PASS** | `tests/orderTrackingTool.test.ts`; `tests/apiRoutes.test.ts` |
| Genuine defects caught & fixed during QA | Fix failures and re-run suite | 1) Fixed `tests/orderTrackingTool.test.ts` (`T502` repeat order). 2) Fixed `PartBPage.tsx` (`handleSelectTab`). 3) Isolated `products/offerUtils.ts`. 4) Added Q14 stemming (`ai/retrieval.ts`). 5) Removed 50-row cap on delayed orders. 6) Connected `baseline.py` + aligned `esbuild` in `package.json` for `npm install`. | **PASS** | Re-run of `npm test` (**51/51**), `npm run lint` (**0 errors**), `npm run build` (**PASS**) |
| Real AI session logs in `/ai-logs` | Exported real conversation transcripts | Guide created in `/ai-logs/README.md`, but actual Google AI Studio transcripts must be saved manually by the candidate | **NOT VERIFIED (Manual Step Required)** | `/ai-logs/README.md` |
