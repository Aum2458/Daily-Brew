# Reference Starter Code

`reference/baseline.py` preserves the exact Python starter code provided in Pages 3–4 of the assignment PDF without modification.

## Why There Is a TypeScript Port
Because this web application runs in a Node.js + TypeScript runtime, the exact behaviour of `reference/baseline.py` has been ported to `server/ai/baseline.ts`:
- Loads **every** record in `/kb` on every question (no retrieval, no caching, no shortcuts).
- Injects the entire knowledge base into the exact original `SYSTEM_PROMPT`.
- Calls the official Google Gemini SDK (`@google/genai`).
- Records real `input_tokens`, `output_tokens`, and wall-clock `latency_s` (rounded to 2 decimal places).
- Saves measured outputs in JSON format inside `/results/`.
