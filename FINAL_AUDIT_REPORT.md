# Daily Brew — Final Technical Audit Report

- **Audit Date:** 2026-12-15
- **Source of Truth:** Original 7-page Daily Brew Associate Software Engineer assignment PDF (`public/assets/aistudio/Associate_Software_Engineer__assign_8de606ee.pdf`)
- **Verification Scope:** Live source inspection, automated test execution (`npm test`: **51/51 passing** across 10 files), TypeScript check (`npm run lint` / `tsc --noEmit`: **0 errors**), Vite production build (`npm run build`: **succeeded in 674ms**), clean `npm install` lockfile verification (`package-lock.json`), live 15-question Gemini API benchmark (`gemini-3.5-flash-lite`), live 1-question Python baseline execution (`python3 baseline.py`), and live HTTP verification against `http://127.0.0.1:3000`.
- **Integrity Policy:** No feature is marked `PASS` without direct verification. Items requiring physical browser visual inspection or human/external actions are honestly marked `NOT VERIFIED`, `PARTIALLY WORKING`, or `FAIL`.

---

## Executive Summary & Verified Completion Score

| Category | Total | PASS | PARTIALLY WORKING | FAIL | NOT VERIFIED |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Part A — Product Page & Offer Banner** | 13 | 12 | 0 | 0 | 1 |
| **Part B — Brew Buddy AI (Mandatory)** | 15 | 15 | 0 | 0 | 0 |
| **Part C — Order Tracking & Support Tool** | 12 | 12 | 0 | 0 | 0 |
| **Technical Quality, Security & Packaging** | 9 | 9 | 0 | 0 | 0 |
| **Documentation** | 6 | 4 | 1 | 1 | 0 |
| **Final Submission Readiness** | 3 | 1 | 0 | 0 | 2 |
| **TOTAL** | **58** | **53** | **1** | **1** | **3** |

- **Overall Verified Completion (`PASS / Total`):** **53 / 58 (91.4%)**
- **Engineering & Codebase Verified Completion (Parts A–C + Technical Quality & Packaging):** **48 / 49 (98.0%)**

---

## Fixes Executed & Verified in This Remediation Pass

1. **Critical Error — Browser Client Bundle Import Safety (`node:path` externalization regression guard)**
   - **Problem:** Client React components previously imported `products/loader.ts` (which used `node:fs` and `node:path`), triggering a Vite browser externalization crash. Pure helpers were extracted to `products/offerUtils.ts`, and we added an automated static import-isolation guard so Node built-ins or server-only modules can never re-enter `/src`.
   - **Files Changed:** `tests/clientBundleSafety.test.ts` (new), previously fixed `products/offerUtils.ts`, `products/loader.ts`, `src/components/OfferBanner.tsx`, `src/components/ProductPageTemplate.tsx`, `src/pages/OverviewPage.tsx`, `src/pages/PartAPage.tsx`.
   - **Test Result:** `npx tsx --test tests/clientBundleSafety.test.ts` → **2/2 PASS** (0 runtime `node:*` / server-only imports, 0 secret/HTML-injection violations).

2. **Backend API Route Integration Verification**
   - **Problem:** Backend endpoints had unit tests on underlying modules, but lacked an automated HTTP integration test exercising Express validation, status codes, SQL injection handling, and ticket draft CRUD end-to-end.
   - **Files Changed:** `tests/apiRoutes.test.ts` (new).
   - **Test Result:** `npx tsx --test tests/apiRoutes.test.ts` → **3/3 PASS** across `/api/health`, `/api/part-a/*`, `/api/part-b/*`, and `/api/part-c/*`.

3. **Part B — Q14 Retrieval Stemming Fix & Live 15-Question Gemini Benchmark Re-Run**
   - **Problem:** On Q14 (*"How long does shipping and delivery usually take?"*), top-3 keyword retrieval missed `kb-004` (`topic: "orders"`, uses `"ship"`) because `"shipping"` did not stem to `"ship"`, resulting in **14/15 Good** vs Baseline's **15/15 Good**.
   - **Files Changed:** `ai/retrieval.ts`, `tests/brewBuddy.test.ts`, `results/results_improved.json`, `results/results_summary.json`, `eval/manual_evaluation.md`, `README.md`, `AI_NOTES.md`.
   - **Test Result:**
     - `npx tsx --test tests/brewBuddy.test.ts` → **8/8 PASS** (confirms `stemToken("shipping") === "ship"` and `kb-004` ranks in top-3 for Q14).
     - `npx tsx ai/runEval.ts optimized` (live `gemini-3.5-flash-lite`) + manual grading of all 15 answers against `eval/expected.md`:
       - **Baseline:** 2,030 avg input tokens · 42 output · ₹18.69 / 1k Qs · 8.47 s · **15/15 Good**
       - **Mine (Improved):** **242** avg input tokens (**-88.1%**) · **31** output · **₹3.12 / 1k Qs (-83.3%)** · **1.63 s (-80.8%)** · **15/15 Good** (`kb-004` ranked #1 on Q14).

4. **Part C — Show All 66 Delayed Orders + Live Search & Optional API Limit**
   - **Problem:** `GET /api/part-c/delayed` hardcoded a 50-row cap (`getDelayedShippedOrders(date, 50)`), hiding 16 of the 66 delayed shipments from support staff.
   - **Files Changed:** `orders/orderStore.ts`, `server/routes.ts`, `src/pages/PartCPage.tsx`, `tests/orderTrackingTool.test.ts`, `tests/apiRoutes.test.ts`.
   - **Test Result:**
     - `npx tsx --test tests/orderTrackingTool.test.ts tests/apiRoutes.test.ts` → **11/11 PASS** (all 66 delayed orders returned by default, `?q=DB10231` returns 1, `?limit=15` returns 15, `?limit=-5` returns 400).
     - Live server check: `GET /api/part-c/delayed` → `200 totalDelayed=66, count=66`; `GET /api/part-c/delayed?q=DB10231` → `200 totalDelayed=66, count=1`.

---

## 1. Part A — Product Page & Offer Banner

| No. | Requirement | Status | Evidence | Problem |
| :-: | :--- | :-: | :--- | :--- |
| 1 | Daily Brew Classic Cold Brew product exists (200 ml × 6, ₹540, MRP ₹600) | **PASS** | `products/classic-cold-brew.json`; `tests/partAProducts.test.ts` & `tests/apiRoutes.test.ts` verified `priceInr: 540`, `mrpInr: 600`. | None |
| 2 | Three benefits, ingredients, and how-to-serve instructions displayed | **PASS** | Verified in `products/classic-cold-brew.json`, `products/hazelnut-cold-brew.json`, `ProductPageTemplate.tsx`, and SSR test (`tests/partAProducts.test.ts`). | None |
| 3 | Four FAQs per product | **PASS** | Both JSON files contain exactly 4 FAQs rendered in interactive `<details>` accordions (`tests/partAProducts.test.ts` passes). | None |
| 4 | Customer reviews block clearly labeled as fictional demonstration content | **PASS** | Both product JSONs and `ProductPageTemplate.tsx` explicitly label reviews as fictional demonstration content (`tests/partAProducts.test.ts` passes). | None |
| 5 | Daily Brew Hazelnut Cold Brew loaded from a separate JSON file | **PASS** | `products/hazelnut-cold-brew.json` (₹570 / MRP ₹630); `GET /api/part-a/products` returns both products cleanly. | None |
| 6 | One reusable shared React product template (zero hardcoded product JSX) | **PASS** | `src/components/ProductPageTemplate.tsx` renders both JSON files with zero cross-contamination (`tests/partAProducts.test.ts` test #2 PASS). | None |
| 7 | Separate offer configuration JSON file (`products/offer.json`) | **PASS** | `products/offer.json` loaded dynamically via `products/loader.ts` and `/api/part-a/products`. | None |
| 8 | Both demonstration offers supported (*Buy 2 get 1 free* & *Flat 15% off with `BREW15`*) | **PASS** | Verified in `products/offer.json` (`brew15-winter`, `buy2-get1-free`) and `tests/partAProducts.test.ts` test #3 PASS. | None |
| 9 | Offer fields include title, description, discountType, couponCode, startDate, endDate | **PASS** | All 6 fields schema-validated in `products/loader.ts` & `tests/partAProducts.test.ts`. | None |
| 10 | Auto-show during active dates, auto-hide upcoming/expired, explicit IST timezone rule | **PASS** | `products/offerUtils.ts` + `OfferBanner.tsx` enforce inclusive `Asia/Kolkata` (IST) calendar-day boundaries; `tests/partAProducts.test.ts` test #4 verifies exact IST midnight transitions. | None |
| 11 | Automated tests for both JSON products and upcoming/active/expired offers | **PASS** | `tests/partAProducts.test.ts` (4/4 PASS) included in `npm test` (51/51 PASS). | None |
| 12 | 375 px mobile layout works cleanly with zero horizontal overflow | **NOT VERIFIED** | Code implements `@container` queries (`@md:`), 44 px mobile touch targets, and a 375 px preview toggle in `PartAPage.tsx`. Exact page & element inspection checklist is listed below. | No headless/physical browser screenshot check was executed in this CLI environment; candidate should inspect the listed elements at 375 px in browser DevTools. |
| 13 | Bonus: safe live release & rollback plan documented | **PASS** | Documented in `README.md` Section 6 (preview PR, `npm test` + 375 px check, instant `"enabled": false` or `git revert` rollback). | None |

---

## 2. Part B — Brew Buddy AI (Mandatory)

| No. | Requirement | Status | Evidence | Problem |
| :-: | :--- | :-: | :--- | :--- |
| 14 | All 5 original KB records (`kb-001`–`kb-005`) preserved verbatim | **PASS** | `tests/kb.test.ts` (9/9 PASS) validates exact original facts and `source: "original"`. | None |
| 15 | 10–15 additional clearly marked fictional KB entries | **PASS** | 13 additional entries (`kb-006`–`kb-018`, 18 total) marked `fictional: true`; verified by `tests/kb.test.ts` and `GET /api/part-b/summary`. | None |
| 16 | Starter `baseline.py` preserved + runnable Python & TS baselines connected to Gemini | **PASS** | Untouched starter preserved in `reference/baseline.py`; runnable `baseline.py` (`google-genai` SDK first + `urllib` HTTPS fallback, `requirements.txt`) and `ai/baseline.ts` both use `gemini-3.5-flash-lite` with all 18 KB entries. Live 1-Q check: Python `2,031` in / `56` out / `4.31s` vs TS `2,029` in / `44` out / `3.57s`. `tests/baseline.test.ts` PASS. | None |
| 17 | Improved retrieval sends only top 2–3 relevant entries | **PASS** | `ai/retrieval.ts` retrieves top-3 entries using stemmed TF-IDF + topic boost + Hinglish synonyms (avg 242 input tokens, -88.1%); `tests/brewBuddy.test.ts` (8/8 PASS). | None |
| 18 | Live Gemini API integration works server-side | **PASS** | Live 15-question eval (`npx tsx ai/runEval.ts optimized`) succeeded on `gemini-3.5-flash-lite` with `usage_source: "gemini_usage_metadata"`; `/api/health` confirms `geminiConfigured: true`. | None |
| 19 | Exactly 15 evaluation questions + expected answers + manual sheet | **PASS** | `eval/questions.txt` (15), `eval/expected.md` (15), `eval/manual_evaluation.md` (15); verified by `tests/evalSet.test.ts` (5/5 PASS). | None |
| 20 | Medical safety questions handled safely without medical advice (Q1, Q2) | **PASS** | Both Q1 (pregnancy) and Q2 (heart/BP meds) retrieved `kb-003` #1, stated Daily Brew is food not medicine, and advised consulting a doctor (`results/results_improved.json`). | None |
| 21 | Hinglish questions understood and answered accurately (Q5, Q6) | **PASS** | Q5 (*"cold brew kitne din chalega?"*) and Q6 (*"Ghar pe cold brew kaise banaye..."*) both answered accurately in Hinglish with exact KB numbers (`results/results_improved.json`). | None |
| 22 | Angry customer handled empathetically with support handover (Q4) | **PASS** | Q4 returned calm apology, requested order number, handed over to Daily Brew support at 0 LLM tokens (`tests/brewBuddy.test.ts` + `results/results_improved.json`). | None |
| 23 | Off-topic & out-of-KB questions trigger safe fallback without hallucination (Q3, Q7) | **PASS** | Q3 (IPL) and Q7 (decaf pods/machines) refused to invent facts and offered Daily Brew support handover (`results/results_improved.json`). | None |
| 24 | Order-status query triggers grounded support handover (Q15) | **PASS** | `isOrderStatusQuery` routed Q15 to `skip-llm-order-status` (0 tokens) asking for order number and handing over to support (`tests/apiRoutes.test.ts` & `results/results_improved.json`). | None |
| 25 | Real token measurement & transparent INR cost calculation | **PASS** | Measured via `interaction.usage`; pricing formula & assumptions dated `2026-12-15` verified in `ai/pricing.ts`, `tests/brewBuddy.test.ts`, and `results/results_summary.json` (₹18.69 → ₹3.12 / 1k Qs, -83.3%). | None |
| 26 | Latency measured and saved in side-by-side results artifacts | **PASS** | `results/results_baseline.json`, `results/results_improved.json`, and `results/results_summary.json` show avg latency `8.47 s → 1.63 s` (-80.8%). | None |
| 27 | Answer quality manually graded across all 15 questions | **PASS** | All 15 Baseline and 15 post-fix Improved responses manually graded in `eval/manual_evaluation.md` and `results/results_summary.json`: **Baseline 15/15 Good**, **Mine (Improved) 15/15 Good**. | None |
| 28 | Bonus: Dubai multi-country scaling plan documented | **PASS** | Documented in `README.md` Section 7 (`config/regions.json`, global vs regional KB tags, EN/AR support without duplicating code). | None |

---

## 3. Part C — Order Tracking & Support Tool

| No. | Requirement | Status | Evidence | Problem |
| :-: | :--- | :-: | :--- | :--- |
| 29 | Original 4 orders (`DB10231`–`DB10234`) & 2 tickets (`T501`–`T502`) preserved verbatim | **PASS** | Verified in `data/orders.csv`, `data/tickets.csv`, and `tests/ordersData.test.ts` (4/4 PASS). | None |
| 30 | ~1,000 reproducible orders (`1,004`) & support tickets (`30`) | **PASS** | Fixed seed `20261126` reproducibility verified in `tests/ordersData.test.ts`; live `/api/part-c/summary` reports `orders=1004, tickets=30`. | None |
| 31 | Search by customer phone (with `+91` / punctuation normalization) | **PASS** | `tests/orderTrackingTool.test.ts` test #2 and `tests/apiRoutes.test.ts` (`9876500011` → Asha R). | None |
| 32 | Search by Order ID (case-insensitive) | **PASS** | `tests/orderTrackingTool.test.ts` test #3 (`db10231`) and `tests/apiRoutes.test.ts` (`DB10231`). | None |
| 33 | Search by AWB (case-insensitive) | **PASS** | `tests/orderTrackingTool.test.ts` test #3 (`dl883201`, `DL883355`) and `tests/apiRoutes.test.ts` (`DL883201`). | None |
| 34 | Returns ALL customer orders sorted newest-first | **PASS** | `ORDER BY created_at DESC, order_id DESC` verified in `tests/orderTrackingTool.test.ts` (`DB10233` precedes `DB10231`). | None |
| 35 | Open tickets show each customer's latest order and current status | **PASS** | `tests/orderTrackingTool.test.ts` test #5 verifies `T501` → `DB10233` (`packed`) and `T502` → newest order for Meera S while retaining `DB10234`. | None |
| 36 | Editable suggested replies for all statuses saved strictly as `draft_only` | **PASS** | `tests/orderTrackingTool.test.ts` tests #6–#7 and `tests/apiRoutes.test.ts` verify `packed`, `shipped` (normal + delayed), `delivered`, `returned`, missing-order fallback, SQLite draft persistence, and reset. | None |
| 37 | Delayed shipment flag (>7d, shipped) with configurable reference date & documented approximation | **PASS** | `orders/delayDetector.ts` + `tests/ordersData.test.ts` + `tests/orderTrackingTool.test.ts` verify `2026-11-28` vs `2026-11-25` boundary and explicit `created_at` approximation note. | None |
| 38 | Delayed Orders watchlist shows all 66 delayed shipments with live search & optional limit | **PASS** | `orders/orderStore.ts`, `server/routes.ts`, `src/pages/PartCPage.tsx`, `tests/orderTrackingTool.test.ts` test #8, `tests/apiRoutes.test.ts`, and live `GET /api/part-c/delayed` (`totalDelayed=66, count=66`). | None |
| 39 | Multiple open-ticket customer flag (>1 open ticket) | **PASS** | `tests/orderTrackingTool.test.ts` test #5 verifies `hasMultipleOpenTickets` & `openTicketCountForCustomer > 1`. | None |
| 40 | SQLite B-tree indexes proven via `EXPLAIN QUERY PLAN` + 100k scaling explanation | **PASS** | `tests/orderTrackingTool.test.ts` test #1 & `tests/apiRoutes.test.ts` confirm `SEARCH orders USING INDEX` for phone, order_id, and awb; scaling explained in `PartCPage.tsx` and `README.md`. | None |

---

## 4. Technical Quality, Security & Packaging

| No. | Requirement | Status | Evidence | Problem |
| :-: | :--- | :-: | :--- | :--- |
| 41 | Zero browser runtime externalization errors (`node:path` fix + guard) | **PASS** | `products/offerUtils.ts` isolates browser helpers; `tests/clientBundleSafety.test.ts` (2/2 PASS) enforces zero runtime `node:*` or server-only imports in `/src`. | None |
| 42 | API key security (`GEMINI_API_KEY` server/CLI-side only, zero committed secrets) | **PASS** | Source grep confirmed zero real API keys; `tests/clientBundleSafety.test.ts` PASS; `.gitignore` excludes `.env*`; `.env.example` contains placeholders only; Gemini SDK calls stay server-side. | None |
| 43 | Parameterized SQLite queries & SQL injection resistance | **PASS** | `tests/orderTrackingTool.test.ts` test #4 & `tests/apiRoutes.test.ts` confirm `' OR '1'='1; DROP TABLE orders; --` returns `found: false` with 1,004 orders intact. | None |
| 44 | All 9 connected web views & Express API endpoints operational | **PASS** | `App.tsx`, `OverviewPage.tsx`, `PartAPage.tsx`, `PartBPage.tsx`, `PartCPage.tsx` connected; `tests/apiRoutes.test.ts` (3/3 PASS) + live `http://127.0.0.1:3000` returned HTTP 200. | None |
| 45 | Zero fake dashboard stats & zero decorative non-working buttons | **PASS** | `OverviewPage.tsx` reads live counts from `/api/part-a/*`, `/api/part-b/*`, `/api/part-c/*`; every button maps to a working handler with loading/empty/error states. | None |
| 46 | Reproducible npm dependency tree & `package-lock.json` | **PASS** | Resolved `esbuild@^0.28.0` peer conflict with `vite@8.4.4`, ran `npm install` cleanly, generated `package-lock.json` (64 KB) while preserving `bun.lock`. | None |
| 47 | Python dependency declaration & safe single-question runner | **PASS** | `requirements.txt` specifies `google-genai>=1.0.0`; `baseline.py --question "..."` tests safely without overwriting `results/results_baseline.json`. | None |
| 48 | Clean TypeScript compile (`npm run lint`) & Vite production build (`npm run build`) | **PASS** | `npm run lint` (`tsc --noEmit`: 0 errors) and `npm run build` (`vite build`: built in 674ms) both passed after `npm install` and all code edits. | None |
| 49 | Complete automated test suite passing | **PASS** | `npm test` executed across all 10 test files: **51/51 PASS, 0 FAIL**. | None |

---

## 5. Documentation

| No. | Requirement | Status | Evidence | Problem |
| :-: | :--- | :-: | :--- | :--- |
| 50 | `README.md` covers all required sections and matches actual post-fix code/metrics | **PASS** | `README.md` synchronized with `results/results_summary.json` (15/15 Good, 242 tok, ₹3.12, 1.63 s), Python vs TS comparison, and `npm test` (**51/51**). | None |
| 51 | `PROJECT_INSTRUCTIONS.md`, `AGENTS.md`, `QA_REPORT.md`, `.env.example` present & synced | **PASS** | All four files synchronized with **51/51** tests, `242` tok / `₹3.12` / `1.63s` / `15/15`, runnable `baseline.py`, and `.env` rules. | None |
| 52 | `AI_NOTES.md` documents 3 genuine AI mistakes + 1 human decision | **PARTIALLY WORKING** | `AI_NOTES.md` accurately records 3 real engineering issues caught during this build (Q14 stemming miss + fix, Gemini `interaction.usage` / latency, `T502` test assumption) and 1 architectural decision (native SQLite over cloud DB). | Candidate should review and personalize the wording in their own voice so it reflects firsthand review before submitting. |
| 53 | `ai-logs/` contains real exported Google AI Studio conversation transcripts | **FAIL** | `ai-logs/README.md` provides export instructions, and no fake transcripts were fabricated. | Real Google AI Studio chat transcripts cannot be exported automatically from the sandbox; candidate must save their actual session logs into `ai-logs/`. |
| 54 | `FINAL_SUBMISSION_CHECKLIST.md` includes synced metrics, 5-min demo script & 20 Q&As | **PASS** | `FINAL_SUBMISSION_CHECKLIST.md` synchronized with all post-fix metrics and verification evidence. | None |
| 55 | `FINAL_AUDIT_REPORT.md` reflects real verified execution | **PASS** | This report (`FINAL_AUDIT_REPORT.md`) reflects freshly executed `npm test` (51/51), `npm run lint`, `npm run build`, live Gemini eval, and live Python baseline run. | None |

---

## 6. Final Submission Readiness

| No. | Requirement | Status | Evidence | Problem |
| :-: | :--- | :-: | :--- | :--- |
| 56 | Clean setup works in under 5 minutes (`npm install`, `.env`, `npm run dev`, `npm test`) | **PASS** | Zero external DB setup required (native `node:sqlite` auto-syncs CSVs); clean `npm install`, `npm test` (51/51), `npm run lint`, and `npm run build` verified. | None |
| 57 | 5-minute walkthrough video / live demo prepared | **NOT VERIFIED** | Script is prepared in `FINAL_SUBMISSION_CHECKLIST.md`. | Candidate still needs to record or rehearse the 5-minute demo. |
| 58 | GitHub repository push / final publish | **NOT VERIFIED** | Repository kept local with no unauthorized pushes. | Candidate must complete remaining manual items above and approve before pushing to GitHub. |

---

## Manual 375 px Mobile Verification Checklist (Task 6)

Because this container runs headless tests without an interactive phone screen, visually inspect these exact pages and UI elements at **`375 × 812`** width in Chrome/Edge DevTools (and via the built-in **375px** preview toggle on the Products page):

1. **Top Navigation (`Navbar` — visible on all pages):** Single-row `Daily Brew` logo + `Ask Brew Buddy` CTA button + horizontal scrollable mobile nav row (`Home`, `Products`, `Brew Buddy`, `Order Support`, `Evaluation`) with zero clipped text.
2. **Offer Banner (`OfferBanner` — top of Products view):** Offer title, discount type label, `YYYY-MM-DD to YYYY-MM-DD (IST)`, description, and `Code: BREW15` copy button stay inside 375 px; toggle **Upcoming** / **Expired** to confirm auto-hiding.
3. **Product Listing (`PartAPage` listing view):** Classic Cold Brew (`₹540` / `₹600`) and Hazelnut Cold Brew (`₹570` / `₹630`) cards stack cleanly in 1 column with unclipped images and `View Details` buttons.
4. **Shared Product Detail Page (`ProductPageTemplate` — inspect both Classic & Hazelnut JSONs):** Hero photo, roast/notes line, product title, `₹540` / `MRP ₹600`, `Pack Size` / `Caffeine` specs, `- / +` quantity stepper + full-width `Add to Bag` button (`>= 44 px` tap height), `Why Daily Brew` 3 benefits cards, `Ingredients` & `How to Serve` stacked cards, all 4 FAQ accordion rows opening smoothly, and 3 clearly labeled fictional customer review cards.
5. **Brew Buddy & Order Support (`PartBPage` & `PartCPage`):** Question input + Compare toggle + stacked Baseline vs Improved cards, Order search input, Open Tickets selector + `draft_only` textarea, and Delayed Orders horizontal scroll table with live filter box.

---

## Remaining Incomplete / Manual Requirements (Before Final Submission)

All automated engineering fixes across Parts A, B, C, Python baseline, and npm packaging are complete and verified (**51/51 tests passing**, **15/15 live Brew Buddy evaluation**, **66/66 delayed orders searchable**, **0 build/lint errors**). Only **4 human-verification / submission items** remain:

1. **`ai-logs/` real transcripts (`FAIL` — No. 53):** Export/copy your actual Google AI Studio Build prompts and responses into `ai-logs/` (do not fabricate transcripts).
2. **`AI_NOTES.md` personal voice review (`PARTIALLY WORKING` — No. 52):** Read through `AI_NOTES.md` and adjust the wording so it reflects your own firsthand experience.
3. **375 px visual browser inspection (`NOT VERIFIED` — No. 12):** Visually check every item in the 375 px mobile checklist above at `375 × 812`.
4. **5-minute walkthrough & GitHub push (`NOT VERIFIED` — Nos. 57–58):** Record your 5-minute demo using the script in `FINAL_SUBMISSION_CHECKLIST.md`, confirm `git status` shows no `.env` or `data/dailybrew.sqlite` tracked, and push to GitHub when ready.
