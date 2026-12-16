# AI Notes — Daily Brew Assignment

## 3 Places Where the AI Got Something Wrong or Sub-Optimal (and How I Caught & Fixed It)

### 1. Part B Retrieval Miss on Q14 ("How long does shipping and delivery usually take?")
- **What went wrong:** In an earlier 15-question test run, the improved retrieval version scored lower than the baseline on answer quality even though it used fewer tokens.
- **How I caught it:** I checked the actual answers and retrieved knowledge-base IDs instead of only looking at token savings. For Q14, the search picked `kb-015`, `kb-016`, and `kb-018` because they matched words like "delivery" and "shipping," pushing `kb-004` (which uses "ship" instead of "shipping") down to 4th place.
- **How I fixed it:** Stemming/matching variants (`shipping` / `ship`, `delivery` / `deliver`) and shipping-timeline terms were added in `ai/retrieval.ts`, a test was added in `tests/brewBuddy.test.ts`, and the evaluation was re-run and checked so `kb-004` is retrieved properly.

### 2. Token Usage & Latency Differences During Model Testing
- **What went wrong:** Early model calls either didn't read usage counts from the right response fields or used a slower/heavier setup that added extra delay and thinking overhead.
- **How I caught it:** Testing live calls and checking actual response fields and timing showed that latency and token fields weren't lined up for a fair comparison.
- **How I fixed it:** `ai/geminiClient.ts` was updated to read the actual usage fields properly, and both baseline and improved runs were kept on a consistent, fast setup so the comparison is fair.

### 3. Part C Test Assumption on Starter Ticket T502 (Meera S's Latest Order)
- **What went wrong:** A test in `tests/orderTrackingTool.test.ts` assumed Meera S's (`9876500033`) latest order would always be `DB10234` from the original sample data.
- **How I caught it:** Running the tests showed a newer order ID (`DB10586`) for her because the generated sample data added newer orders with later timestamps. That meant `ORDER BY created_at DESC` in `orders/orderStore.ts` was actually working, while the test assumption was outdated.
- **How I fixed it:** The test was updated to check that T502's latest order matches Meera S's newest order while still verifying that original starter order `DB10234` is present in her history.

## 1 Decision Made Against the Default / AI Suggestion (and Why)

- **Decision:** Used local built-in SQLite (`node:sqlite`) and local JSON/CSV files instead of setting up a cloud database like Firebase Firestore or hosted PostgreSQL.
- **Why:** The assignment asks for a setup that runs easily in under 5 minutes and treats SQLite as a helpful bonus for Part C. Local SQLite avoids external accounts or cloud setup issues, lets indexes be checked directly, and keeps the sample CSV/JSON data easy to inspect during review and in my live walkthrough.