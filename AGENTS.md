# AGENTS.md — AI Coding Instructions for Daily Brew

## Project Overview
Daily Brew is a full-stack TypeScript web application completing all three modules of the take-home assignment:
- **Part A:** Mobile-first, JSON-driven Product Page template and date-controlled Offer Banner.
- **Part B (Mandatory):** Brew Buddy AI customer assistant comparing the naive baseline against an optimized cost-saving pipeline with measured token and latency benchmarks.
- **Part C:** Internal "Where is my order?" support tool with ~1,000 orders, SQLite/indexed search, open tickets, editable suggested replies, and delay/multi-ticket flags.

## Folder Structure & Conventions
- `/src/components` — Reusable React UI components.
- `/src/pages` — Top-level pages (`OverviewPage`, `PartAPage`, `PartBPage`, `PartCPage`).
- `/server` — Express API route handlers and SQLite database helper (`node:sqlite`).
- `/ai` — Gemini API client (`@google/genai`), KB loader, baseline engine, optimized engine, and retrieval logic.
- `/kb` — Knowledge base entries (`kb-001` to `kb-005` preserved verbatim, plus additional realistic entries).
- `/products` — Product JSON files and `offer.json` banner configuration.
- `/orders` — CSV parsing, 1,000-row order generator, SQLite indexing, and reply template helpers.
- `/data` — Starter and generated CSV files (`orders.csv`, `tickets.csv`).
- `/eval` — Evaluation test questions (`questions.txt`) and expected criteria (`expected.md`).
- `/results` — Saved benchmark output JSONs (`results_baseline.json`, `results_optimized.json`).
- `/tests` — Automated unit/integration tests executed via `npm test`.
- `/documentation` — Architecture notes and requirement checklist.
- `/ai-logs` — Exported AI coding session logs.

## How to Run
1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
2. Run `npm install`.
3. Run `npm run dev` (starts Express + Vite on `http://localhost:3000`).
4. Run `npm test` to execute automated tests and `npm run lint` to type-check.

## Rules & What NOT to Do
- **Never commit API keys** or call the Gemini SDK from browser code—keep all Gemini calls server-side in `/ai` and `/server`.
- **Never hard-code product content** in React JSX for Part A; load everything from `/products/*.json`.
- **Never invent medical advice or conflicting company policies** in `/kb` or prompts.
- **Never fabricate benchmark numbers**—always measure real token usage and latency from actual Gemini API responses.
- **Keep code beginner-friendly**, modular, and clearly typed with TypeScript.
