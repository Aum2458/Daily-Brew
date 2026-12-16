# FINAL_SUBMISSION_CHECKLIST.md

Complete technical audit against all 7 pages of the original Daily Brew assignment PDF, plus your **5-Minute Demonstration Script**, **20 Technical Interview Questions & Simple Answers**, and **GitHub Repository Push Steps**.

---

## 1. Complete Assignment Audit Matrix

### Submission & Process Requirements (PDF Pages 1–2)

| Expected Feature | Implemented Feature | Relevant File(s) | Actual Test / Audit Evidence | Status | Remaining Work |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `CLAUDE.md` or `AGENTS.md` at root | Root `AGENTS.md` + `PROJECT_INSTRUCTIONS.md` | `/AGENTS.md`, `/PROJECT_INSTRUCTIONS.md` | Verified present at repo root with structure, run steps & rules | **Complete** | None |
| `/ai-logs` with real transcripts | `/ai-logs/README.md` with manual export instructions (zero fake logs created) | `/ai-logs/README.md` | Verified no fabricated transcripts exist | **Pending User Action** | Export/paste your actual Google AI Studio prompts & responses into `/ai-logs/*.md` before pushing |
| `AI_NOTES.md` (3 mistakes + 1 human decision) | Documented 3 real issues caught during build/testing + 1 SQLite vs cloud DB architectural decision | `/AI_NOTES.md` | Verified grounded in real project events (`Q14`, `interaction.usage`, `T502` test) | **Needs User Review** | Review and edit in your own voice to confirm personal ownership |
| `README.md` (<5 min setup, results, next week) | Full README covering setup, all 3 parts, measured table, Python vs TS baseline, scaling, bonuses & next week | `/README.md` | Commands verified (`npm install`, `npm run dev`, `npm test` 51/51, `npm run lint`, `npm run build`, `python3 baseline.py`) | **Complete** | None |
| Valid npm lockfile & reproducible deps | `package-lock.json` generated cleanly via `npm install` + `requirements.txt` for Python SDK | `/package.json`, `/package-lock.json`, `/requirements.txt` | `npm install` & `npm ls --depth=0` exit 0 cleanly | **Complete** | None |
| No API keys committed (`.env.example` only) | `.env.example` holds placeholders only; `.env*` excluded in `.gitignore` | `/.env.example`, `/.gitignore` | Zero real keys in source; client bundle guard passes | **Complete** | Double-check `git status` before pushing |
| 5-minute Loom / screen recording | Script prepared in Section 2 below | `/FINAL_SUBMISSION_CHECKLIST.md` | Ready to record | **Pending User Action** | Record your ≤5-minute walkthrough video |

### Part A — Product Page Template & Offer Banner (PDF Page 5)

| Expected Feature | Implemented Feature | Relevant File(s) | Actual Test / Audit Evidence | Status | Remaining Work |
| :--- | :--- | :--- | :--- | :---: | :--- |
| Product 1: Classic Cold Brew 200 ml × 6, ₹540 / MRP ₹600 | JSON with ₹540, MRP ₹600, 3 benefits, ingredients, how to serve, 4 FAQs, fictional reviews | `/products/classic-cold-brew.json` | `tests/partAProducts.test.ts` & `tests/apiRoutes.test.ts` PASS | **Complete** | None |
| Product 2 from second JSON proving reuse | Hazelnut Cold Brew 200 ml × 6 JSON rendered via the exact same shared template | `/products/hazelnut-cold-brew.json`, `/src/components/ProductPageTemplate.tsx` | `tests/partAProducts.test.ts` proves zero cross-contamination via SSR HTML | **Complete** | None |
| Date-controlled Offer Banner (auto-hides) | Separate `offer.json` with *Flat 15% off (BREW15)* & *Buy 2 get 1 free*; IST inclusive calendar boundaries | `/products/offer.json`, `/products/offerUtils.ts`, `/src/components/OfferBanner.tsx` | `tests/partAProducts.test.ts` PASS (upcoming, active, expired & IST midnight) | **Complete** | None |
| Mobile-first 375 px layout | CSS `@container` responsive layout, 44 px+ touch targets, 375 px preview toggle | `/src/components/ProductPageTemplate.tsx`, `/src/pages/PartAPage.tsx` | Verified in CSS & preview toggle | **Visual Check Recommended** | Visually inspect listed Part A elements in Chrome DevTools at 375 px |
| Bonus: Safe live release plan | Staging preview, automated test gate, and instant JSON rollback plan | `/README.md` (Section 6) | Present and verified | **Complete** | None |

### Part B (Mandatory) — Brew Buddy AI Assistant (PDF Pages 2–5)

| Expected Feature | Implemented Feature | Relevant File(s) | Actual Test / Audit Evidence | Status | Remaining Work |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `/kb` with 5 original + 10–15 extra entries | 5 original verbatim (`kb-001`–`kb-005`) + 13 fictional demo (`kb-006`–`kb-018`) + validator | `/kb/*.json`, `/ai/kbValidator.ts`, `/ai/kbLoader.ts` | `tests/kb.test.ts` PASS; live `GET /api/part-b/summary` (`kbCount: 18`) | **Complete** | None |
| Preserve starter `baseline.py` & connect provider | Untouched starter in `reference/baseline.py`; runnable Gemini-connected `baseline.py` (`google-genai` SDK + HTTPS fallback) + TS baseline | `/baseline.py`, `/reference/baseline.py`, `/ai/baseline.ts` | `tests/baseline.test.ts` PASS; live 1-Q Python run (`2,031` in / `4.31s`) | **Complete** | None |
| 15-question test set + `expected.md` | Exact 15 questions across all required categories + `expected.md` + `manual_evaluation.md` | `/eval/questions.txt`, `/eval/expected.md`, `/eval/manual_evaluation.md` | `tests/evalSet.test.ts` PASS | **Complete** | None |
| Cost optimization (≥1 technique) | 4 techniques: Stemmed Top-3 retrieval, Skip-LLM order handover, normalized caching, Flash-Lite routing | `/ai/optimized.ts`, `/ai/retrieval.ts` | `tests/brewBuddy.test.ts` PASS (including Q14 `kb-004` stemming check) | **Complete** | None |
| Measured comparison table & cost formula | Real Gemini API run (`gemini-3.5-flash-lite`): Baseline ₹18.69/1k (15/15) vs Mine ₹3.12/1k (**15/15**, -88.1% tokens, -83.3% cost, -80.8% latency) | `/results/results_baseline.json`, `/results/results_improved.json`, `/results/results_summary.json`, `/README.md` | Live `GET /api/part-b/eval -> 200`; all 15 answers manually graded | **Complete** | None |
| Bonus: Dubai multi-country setup | Shared global KB + regional config/tags + Arabic/English prompt plan | `/README.md` (Section 7) | Present and verified | **Complete** | None |

### Part C — "Where Is My Order?" Support Tool (PDF Pages 6–7)

| Expected Feature | Implemented Feature | Relevant File(s) | Actual Test / Audit Evidence | Status | Remaining Work |
| :--- | :--- | :--- | :--- | :---: | :--- |
| Preserve starter CSVs + grow to ~1,000 rows | 4 original orders & 2 original tickets preserved; fixed-seed generator creates 1,004 orders & 30 tickets | `/data/orders.csv`, `/data/tickets.csv`, `/orders/generateData.ts`, `/orders/csvValidator.ts` | `tests/ordersData.test.ts` PASS | **Complete** | None |
| Search by phone, order ID, or AWB (newest first) | Indexed parameterized SQLite search returning all of that customer's orders newest first | `/orders/orderStore.ts`, `/server/routes.ts`, `/src/components/OrderLookupPanel.tsx` | `tests/orderTrackingTool.test.ts` + `tests/apiRoutes.test.ts` PASS | **Complete** | None |
| Open tickets + latest order + editable status replies | Open ticket queue paired with newest order, templates for packed/shipped/delivered/returned, SQLite draft-only persistence | `/orders/replyTemplates.ts`, `/src/components/OpenTicketsWorkspace.tsx` | `tests/orderTrackingTool.test.ts` PASS; live `GET /api/part-c/tickets` (`totalOpen: 25`) | **Complete** | None |
| Delayed (>7d) & Multi-Open-Ticket (>1) flags | All **66** delayed shipments returned with live search + configurable reference date; multi-open-ticket customer flags | `/orders/delayDetector.ts`, `/src/pages/PartCPage.tsx` | `tests/orderTrackingTool.test.ts` + `tests/apiRoutes.test.ts` (`totalDelayed: 66, count: 66`) | **Complete** | None |
| 1 lakh orders scaling answer + SQLite bonus | Native `node:sqlite` with B-tree indexes verified by `EXPLAIN QUERY PLAN` + full scaling explanation | `/orders/orderStore.ts`, `/README.md` (Section 8) | `tests/orderTrackingTool.test.ts` + `tests/apiRoutes.test.ts` PASS | **Complete** | None |

---

## 2. Five-Minute Demonstration Script (Video Walkthrough)

Target length: **4 minutes 30 seconds** (leaves comfortable buffer under the 5-minute max).

1. **Introduction (0:00 – 0:40)**
   - Open the **Home Dashboard** (`http://localhost:3000`).
   - Say: *"Hi, I'm [Your Name]. This is my Daily Brew submission connecting all three parts—Part A Storefront, Part B Brew Buddy AI, and Part C Order Support—on one React, TypeScript, Express, and native SQLite stack. Notice every metric on this home dashboard is live from the backend: 2 JSON products, our measured ₹3.12 vs ₹18.69 Brew Buddy cost, 1,004 indexed orders, and 25 open support tickets."*
2. **Part A — Product Pages & Offer Banner (0:40 – 1:40)**
   - Click **Products** to show the Product Listing cards (`Classic Cold Brew` ₹540 and `Hazelnut Cold Brew` ₹570).
   - Open **Classic Cold Brew**, scroll briefly through the 3 benefits, ingredients, how to serve, 4 FAQs, and clearly labeled fictional sample reviews; click **Add to Bag** to show live bag feedback.
   - Switch to **Hazelnut Cold Brew** using the top bar to prove the exact same React template renders a second JSON file.
   - Toggle **375px** preview mode to show mobile responsiveness.
   - Click **Upcoming** and **Expired** on the Offer Banner date tester (and toggle between *Flat 15% off BREW15* and *Buy 2 get 1 free*) to demonstrate automatic date-based hiding in IST (`Asia/Kolkata`).
3. **Part B — Brew Buddy Chatbot & Benchmark Results (1:40 – 3:05)**
   - Click **Brew Buddy**. Ask one live question in side-by-side compare mode (for example, `"cold brew kitne din chalega?"` or `"Where is my order DB10231?"` to show the 0-token Skip-LLM handover).
   - Switch to the **Evaluation** tab (`15-Question Benchmark`) and walk through the real comparison table:
     - **Baseline:** 2,030 avg input tokens | 42 output | ₹18.69 / 1k Qs | 8.47 s | **15/15 Good**
     - **Mine (Improved):** 242 avg input tokens (-88.1%) | 31 output | ₹3.12 / 1k Qs (-83.3%) | 1.63 s (-80.8%) | **15/15 Good**
   - Point out the transparent cost formula, same-model (`gemini-3.5-flash-lite`) comparison, and runnable `baseline.py` alongside the untouched `reference/baseline.py`.
4. **Part C — Order Tracking & Support Tickets (3:05 – 4:05)**
   - Click **Order Support**. Search by **Phone** (`9876500011`), then by **Order ID** (`DB10231`), showing all of Asha R's orders sorted newest first with the **Delayed >7d** flag highlighted on `DB10231`.
   - Open the **Open Tickets** workspace, click a flagged ticket (e.g. `T501` or a multi-ticket customer), show the customer's latest order + auto-generated status reply, edit a word, click **Save Draft**, and point out it saves as `draft_only` in SQLite without pretending to send. Also open **Delayed Orders** showing all 66 delayed shipments with live filtering.
   - Briefly show the **SQLite `EXPLAIN QUERY PLAN`** box at the bottom proving B-tree index usage for 1 lakh orders.
5. **One Real Mistake Caught & Corrected (4:05 – 4:45)**
   - Explain the **Q14 retrieval catch and fix**: *"During manual grading of the first 15-question run, I didn't stop at the 83% cost drop—I read every answer. On Q14 ('How long does shipping and delivery usually take?'), unstemmed keyword matching pulled three other entries with 'shipping'/'delivery' and pushed `kb-004` (which uses 'ship') to 4th place, scoring 14/15. Adding deterministic stemming (`shipping → ship`, `takes → take`) and re-running the live Gemini eval moved `kb-004` to rank #1 and brought quality to 15/15 Good while keeping our 88.1% token reduction. Thanks for watching!"*

---

## 3. Twenty Technical Interview Questions & Simple Answers

1. **Why did you use JSON files for Part A instead of writing product details inside React components?**  
   Separating content from layout lets the team add or update products (like Classic and Hazelnut Cold Brew) without editing or re-testing component code, and guarantees a consistent UI across every SKU.
2. **How does your Offer Banner avoid timezone bugs around midnight?**  
   It formats the current timestamp into `YYYY-MM-DD` explicitly in `Asia/Kolkata` (IST) via `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })` and compares inclusive calendar dates, so it does not depend on whatever timezone the user's laptop or cloud server uses.
3. **Why use CSS container queries (`@container`) alongside responsive Tailwind classes in Part A?**  
   Container queries respond to the component's container width—so the template adapts seamlessly both on a real 375 px phone screen and inside the interactive 375 px desktop preview frame.
4. **How did you handle `baseline.py` vs the untouched starter?**  
   The original untouched starter with `NotImplementedError` stays verbatim inside `/reference/baseline.py`, while `/baseline.py` is now connected to Gemini (`google-genai` SDK first with built-in HTTPS fallback) using the exact same model (`gemini-3.5-flash-lite`) and full 18-entry KB as `ai/baseline.ts`.
5. **How does your improved Brew Buddy reduce cost by 83.3%?**  
   It layers three savings: (1) skipping the LLM entirely (0 tokens) for order-status queries via rule-based handover, (2) normalized caching for repeated questions, and (3) stemmed top-3 keyword retrieval so prompts send 3 relevant KB entries instead of all 18 (cutting average input tokens from 2,030 to 242).
6. **Why did both Baseline and Improved use the exact same model (`gemini-3.5-flash-lite`) in the benchmark table?**  
   Using the same provider and model isolates the real impact of retrieval and Skip-LLM so the token, cost, and latency reductions are apples-to-apples rather than skewed by model differences.
7. **What problem did manual grading catch on Q14, and how did you fix it?**  
   Initially, unstemmed keyword search matched `"delivery"` and `"shipping"` in `kb-015`, `kb-016`, and `kb-018`, pushing `kb-004` (which says `"ship"`) into 4th place (14/15). Adding lightweight English stemming (`shipping → ship`, `takes → take`, `delivery → deliver`) moved `kb-004` to #1 and lifted the live score to 15/15 without increasing `topK`.
8. **What was the browser externalization bug in Part A and how did you prevent regressions?**  
   Importing Node `fs`/`path` helpers from `products/loader.ts` into client components broke the Vite browser bundle. Moving pure helpers to `products/offerUtils.ts` and adding `tests/clientBundleSafety.test.ts` ensures `/src` can never import `node:*` or server-only modules at runtime.
9. **How do you prevent Brew Buddy from giving medical advice or hallucinating?**  
   Both the system prompt and `kb-003` explicitly forbid medical advice and require directing pregnancy, heart-condition, and medication questions to a doctor, while requiring refusal + support handover whenever the KB does not contain an answer.
10. **Why is `GEMINI_API_KEY` never used in React frontend code?**  
    Anything bundled into browser JavaScript can be inspected and stolen by any visitor. All Gemini calls happen on the Express server (`/api/part-b/*`), reading `process.env.GEMINI_API_KEY`.
11. **How did you compute estimated cost per 1,000 questions in INR?**  
    For each question: `(input_tokens × input_price_per_million + output_tokens × output_price_per_million) / 1,000,000` in USD, averaged across the 15 questions, multiplied by 1,000, and converted at `1 USD = ₹85.00` (with model pricing and date explicitly stated).
12. **Why did you use a fixed random seed (`20261126`) in the Part C order generator?**  
    A seeded PRNG (Mulberry32) makes the 1,004-row dataset 100% reproducible—anyone running `npm run generate:orders` gets the exact same orders, repeat customers, and delayed shipments, making automated tests deterministic.
13. **Why did you document `created_at` as an approximation for delayed shipments?**  
    The supplied `orders.csv` schema has `created_at` but no `shipped_at` timestamp. Documenting that approximation transparently avoids hiding an assumption, and a configurable `referenceDate` makes the 7-day boundary easy to test.
14. **Why is SQLite much faster than scanning `orders.csv` at 1 lakh (100,000) orders?**  
    Scanning a CSV is `O(N)`—every search reads all 100,000 lines. SQLite B-tree indexes run lookups in `O(log N)` (~17 comparisons for 100,000 rows), taking less than a millisecond.
15. **Why did you make `(customer_phone, created_at DESC, order_id DESC)` a composite index?**  
    It satisfies both `WHERE customer_phone = ?` and `ORDER BY created_at DESC` in one index range scan, returning all of a customer's orders newest-first with no separate sorting step.
16. **How did you verify SQLite actually uses your indexes?**  
    Automated tests (`tests/orderTrackingTool.test.ts`) run `EXPLAIN QUERY PLAN` for phone, order ID, and AWB queries and assert SQLite reports `SEARCH orders USING INDEX ...` rather than a full-table `SCAN orders`.
17. **How do you prevent SQL injection in Part C?**  
    Every SQLite statement uses `db.prepare(...).get/all/run(...)` with `?` bound parameters—never string concatenation—and an automated test passes `' OR '1'='1; DROP TABLE orders; --` to verify zero rows return and the table remains intact.
18. **Why does saving an edited support reply store `deliveryState: "draft_only"`?**  
    Because this internal tool is not wired to WhatsApp or an email server. Labeling it honestly as a local draft prevents support agents from mistakenly believing a customer was already notified.
19. **How would Part C scale past 1 lakh to 10+ lakh orders with dozens of concurrent agents?**  
    Keep the exact same indexed schema, move from single-file SQLite to PostgreSQL for multi-writer concurrency, add keyset pagination on ticket/delayed lists, and separate carrier tracking events (`shipped_at`, `delivered_at`) into an `order_events` table.
20. **How did you structure your tests to catch real bugs instead of mocking everything?**  
    Unit and integration tests run against the real `/kb`, `/products`, `/eval`, `/data` files, real SQLite (`node:sqlite`), and real React SSR (`renderToStaticMarkup`), which caught real bugs like the `T502` repeat-order assumption and the `PartBPage` TypeScript handler mismatch.

---

## 4. GitHub Repository Steps (Run Only When You Are Ready)

> **Note:** No files have been pushed or published. Complete the 2 manual checklist items first (save your real chat transcripts in `/ai-logs/` and review `/AI_NOTES.md`), then run these commands locally:

```bash
# 1. Verify no secrets or .env files are tracked
git status
# Confirm .env and data/dailybrew.sqlite do NOT appear in git status

# 2. Run final local verification
npm test
npm run lint
npm run build

# 3. Initialize or stage your repository
git init
git add .
git commit -m "Complete Daily Brew assignment (Parts A, B, and C)"

# 4. Connect to your GitHub repo and push
git branch -M main
git remote add origin https://github.com/<your-username>/daily-brew-assignment.git
git push -u origin main
```
