# Requirement Checklist

| Requirement | Part | Status |
| :--- | :--- | :--- |
| Initial project architecture, folders, Express server & automated test setup | Setup | Completed |
| Product JSONs (Classic Cold Brew + Hazelnut Cold Brew) & Offer Banner config (`offer.json`) | Part A | Completed (2 product JSONs + 2 demo offers with IST boundary rule) |
| Mobile-first (375px) reusable Product Page template + auto-hiding Offer Banner | Part A | Completed (`ProductPageTemplate` + `OfferBanner` + 375px preview) |
| Expand `/kb` with 10–15 realistic JSON entries alongside `kb-001`–`kb-005` + validation | Part B | Completed (5 original + 13 fictional demo records) |
| 15-question eval set (`eval/questions.txt` & `eval/expected.md`) | Part B | Completed |
| Baseline vs. Optimized Brew Buddy AI (Retrieval, Skip-LLM, Cache, Routing) | Part B | Completed |
| Measured benchmark table & cost formula in `README.md` | Part B | Completed (real live Gemini run: Baseline 15/15 vs Improved 14/15, -83.2% cost) |
| Grow `orders.csv` to ~1,000 realistic rows + SQLite indexed search | Part C | Completed (1,004 orders, 30 tickets, B-tree indexes verified) |
| Open tickets panel, editable status-based replies & delay/multi-ticket flags | Part C | Completed (draft-only persistence, all 4 statuses, both flags) |
| Connected Home Dashboard & all 9 integrated views | App | Completed (real live metrics, zero fake stats, zero dead buttons) |
| Final docs (`README.md`, `AI_NOTES.md`, `PROJECT_INSTRUCTIONS.md`, `QA_REPORT.md`, `FINAL_SUBMISSION_CHECKLIST.md`) | Docs | Completed (user to save real transcripts in `/ai-logs/` & record 5-min video) |
