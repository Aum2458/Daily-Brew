# Session 02 – Brew Buddy Knowledge Base and Baseline

**Tool:** Google AI Studio Build mode (Gemini 4 Neon)  
**Record type:** Curated session log compiled from the actual conversation history supplied by the project owner. It is not an unedited platform export.

## User prompt – Project scaffold

> Create a clean, simple project containing three modules: Part A product pages and offer configuration; Part B knowledge base, original baseline, improved chatbot, retrieval, token tracking and evaluation; Part C order data, customer search, tickets, editable replies and delayed-shipment detection. Use React, TypeScript, Node.js, Gemini API, JSON, CSV, SQLite if supported, and automated testing. Create folders for components, pages, server, ai, kb, products, orders, data, tests, results, documentation and ai-logs. Keep the code understandable for a beginner. Do not build all features yet; create the initial project files and show the folder structure.

## Gemini response – Initial scaffold

Gemini reported that it created the initial React/Express/Vite project structure, root documentation, data and backend modules, React shell, and starter tests. It reported that the initial scaffold passed its build, TypeScript checks and four starter tests. It identified `server.ts` as the Express/Vite server entry point and preserved `baseline.py` as the original Python starter reference.

## User prompt – Knowledge base

> Start building the Brew Buddy knowledge base. Read and preserve the five original assignment facts: cold brew storage at 2–6°C and seven days after opening; beans stored airtight and away from sunlight; a 1:8 coarse-ground coffee-to-water brewing ratio steeped 12–16 hours in the refrigerator; medical questions must be referred to a doctor; orders ship in 1–2 business days and delivery takes 3–7 business days depending on pincode; cold brew has approximately 150 mg caffeine per 200 ml and instant coffee approximately 60 mg per cup. Add 10–15 realistic entries. Store each as JSON with id, topic and text. Mark additional demo data as fictional. Create a loader, validator and tests for invalid JSON, missing IDs, duplicates, empty fields and missing original records.

## Gemini response – Knowledge base completed

Gemini reported creating 18 JSON records in `/kb/`: the five original entries `kb-001` through `kb-005`, plus 13 fictional demonstration entries `kb-006` through `kb-018`. It reported creating a loader and validator in `ai/kbLoader.ts` and `ai/kbValidator.ts`, and tests in `tests/kb.test.ts`. Gemini reported 13 KB-related tests passing.

## User prompt – Baseline implementation

> Build the original Brew Buddy baseline from the assignment. Preserve the original Python source in a reference folder. Because the project runs in Google's Node.js environment, implement an equivalent TypeScript baseline in the backend. The baseline must load and send the complete KB on every question, call Gemini, record answer, input tokens, output tokens and latency, and save results as JSON. Do not add retrieval to the baseline. Test one question first and show that the full KB is included.

## Gemini response – Baseline work

Gemini reported that it preserved `reference/baseline.py`, created `server/ai/baseline.ts`, and wired baseline API and UI functionality. One live test was initially cancelled; the project owner then continued development.

## Important implementation note

The supplied assignment's baseline is Python. The AI Studio project uses Node.js/TypeScript, so the project retained the Python starter reference and implemented a TypeScript baseline intended to reproduce its full-KB behaviour. A later development session also connected a runnable Python baseline.
