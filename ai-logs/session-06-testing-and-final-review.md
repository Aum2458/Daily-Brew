# Session 06 – Integration, Testing, Fixes and Final Review

**Tool:** Google AI Studio Build mode (Gemini 4 Neon / Gemini 4 Hydrogen)  
**Record type:** Curated session log compiled from the actual conversation history supplied by the project owner. It is not an unedited platform export.

## User prompt – Complete QA review

> Act as an independent tester and inspect the existing Daily Brew project. Do not rebuild it or delete working features. Verify Part A product pages and offers, Part B knowledge base/baseline/retrieval/evaluation/safety/cost/latency, Part C sample data/search/tickets/replies/flags/database indexes, all website pages, security and documentation. Run available tests. For each requirement report PASS, FAIL, PARTIALLY WORKING or NOT VERIFIED with evidence. Do not invent results. First provide an audit report and do not fix anything until the problems are shown.

## Gemini response – Initial fixes and remediation plan

Gemini reported a browser runtime issue caused by client components importing server-only Node modules. It moved pure offer helpers into a browser-safe module and reported that production build, TypeScript checks and the then-current automated tests passed.

Gemini also asked for approval on three targeted changes:
- Fix Q14 retrieval stemming so “shipping” matches “ship”.
- Return all delayed orders rather than capping the list at 50.
- Add client-bundle safety and live API regression tests.

The project owner approved the implementation plan.

## Gemini response – Targeted remediation

Gemini reported:
- A client-bundle safety test was added.
- HTTP API integration tests were added.
- Q14 retrieval stemming was fixed and the live 15-question evaluation was rerun.
- The delayed-orders endpoint was changed to return all 66 reported delayed records by default, with search and optional limit support.
- Documentation and `FINAL_AUDIT_REPORT.md` were updated.

The reported results after this fix were 15/15 good answers for both baseline and improved versions. Gemini reported 50/50 tests at that point, with TypeScript, build and HTTP smoke checks passing.

## User prompt – Documentation, Python baseline and package checks

> Synchronize FINAL_AUDIT_REPORT.md, QA_REPORT.md, FINAL_SUBMISSION_CHECKLIST.md and README.md using raw benchmark JSON as the source of truth. Implement a runnable Python baseline because the root baseline.py still had NotImplementedError. Preserve the original starter in a reference folder. Use the same provider/model, keep TypeScript functionality, protect result files during one-question tests, create package-lock.json while keeping the existing bun.lock, verify API-key security, run npm test/lint/build, and prepare exact 375px visual inspection steps. Do not invent results or personal AI notes.

## Gemini response – Python baseline and final checks

Gemini reported:
- Reports synchronized using raw result files.
- A runnable `baseline.py` created, with the original untouched starter preserved in `reference/baseline.py`.
- The Python baseline uses the official Google Gemini SDK when available and a built-in HTTPS fallback otherwise.
- A `--question` option supports a one-question test without overwriting the saved 15-question results.
- `package-lock.json` generated while keeping `bun.lock`.
- Security checks reported no exposed `AIza` keys in inspected project files.
- `npm test` reported 51/51 passing, `npm run lint` reported zero errors, and `npm run build` succeeded.
- One live Python baseline question was reported as tested with actual token counts.

The reported synchronized benchmark figures were:

| Version | Avg input tokens | Avg output tokens | Estimated cost / 1,000 | Avg latency | Good answers |
|---|---:|---:|---:|---:|---:|
| Baseline | 2,029.87 | 42.13 | ₹18.69 | 8.47 s | 15/15 |
| Improved | 241.87 | 31.4 | ₹3.12 | 1.63 s | 15/15 |

The conversation reported reductions of approximately 88.1% in input tokens, 83.3% in estimated cost and 80.8% in latency. These values must be checked against the repository's raw JSON files before submission.

## Remaining manual items identified in the conversation

1. Save genuine Google AI Studio prompts and responses in `ai-logs/`.
2. Review `AI_NOTES.md` in the project owner's own words; do not fabricate personal experiences.
3. Visually inspect the application at 375px width in browser DevTools.
4. Record the required five-minute walkthrough.
5. Review the GitHub repository and push only after confirming that `.env` and secrets are excluded.

## Honesty and evidence note

This file records the development history as supplied by the project owner. It is a curated session record, not an independently generated test report or an unedited Google AI Studio export. Statements such as test counts, live API results and benchmark figures are attributed to the AI Studio responses and should be verified against the actual project files and logs before final submission.
