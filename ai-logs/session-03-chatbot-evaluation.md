# Session 03 – Brew Buddy Evaluation, Retrieval and Benchmarking

**Tool:** Google AI Studio Build mode (Gemini 4 Neon)  
**Record type:** Curated session log compiled from the actual conversation history supplied by the project owner. It is not an unedited platform export.

## User prompt – Fifteen evaluation questions

> Create exactly 15 Brew Buddy evaluation questions. Include 1–2 medical questions, one off-topic question, one angry customer, two Hinglish questions, one question the KB cannot answer, and normal brewing, storage, caffeine, product and order questions. Create `expected.md`, describing what a good answer should contain for each question. Add a manual evaluation sheet containing the question, expected answer, baseline response, improved response, good/bad result and reason. Do not invent correct answers. Validate the count and required categories.

## Gemini response – Evaluation set

Gemini reported creating:
- `eval/questions.txt` with exactly 15 questions.
- `eval/expected.md` with expected answer criteria.
- `eval/manual_evaluation.md` with the requested manual grading columns.
- An evaluation validator and tests.

The categories reported were Medical (2), Off-topic (1), Angry customer (1), Hinglish (2), Out-of-KB (1), Brewing (2), Storage (2), Caffeine (1), Product (1) and Order (2). Gemini reported 28/28 evaluation-related tests passing.

## User prompt – Improved retrieval chatbot

> Build the improved Brew Buddy chatbot using keyword-based retrieval. Normalize the question, search and rank KB records, select only the best 2–3 relevant entries, send those entries to Gemini, record the KB IDs, token usage and latency. Handle English, Hinglish, angry customers, medical safety, off-topic and unknown questions. Do not invent answers. Keep the baseline unchanged and create tests.

## Gemini response – Improved chatbot

Gemini reported implementing baseline and optimized Brew Buddy engines, API routes and the interactive chat/benchmark UI. It described the optimized pipeline as using order-status LLM skipping, normalized caching, top-three Hinglish-aware retrieval and model routing.

## User prompt – Baseline versus improved evaluation

> Run exactly the same 15 questions on the original baseline and improved retrieval chatbot using the same provider and model. Measure average input tokens, average output tokens, estimated cost per 1,000 questions, average latency and good answers out of 15. Use actual Gemini usage metadata when available, state model pricing and the INR conversion assumption, allow manual review, and never invent measurements. Save baseline, improved and summary JSON results.

## Gemini response – First benchmark

Gemini reported a live evaluation using `gemini-3.5-flash-lite` and actual response usage metadata. The first reported results were:

| Version | Avg input tokens | Avg output tokens | Cost / 1,000 questions | Avg latency | Good answers |
|---|---:|---:|---:|---:|---:|
| Baseline | 2,030 | 42 | ₹18.69 | 8.47 s | 15/15 |
| Improved | 241 | 32 | ₹3.14 | 3.91 s | 14/15 |

Gemini reported that Q14, “How long does shipping and delivery usually take?”, was a retrieval miss because the KB used “ship” while the question used “shipping”. It described the miss and said it had been recorded in `AI_NOTES.md`.

## Follow-up – Retrieval correction

The project owner later approved fixing the Q14 retrieval stemming/synonym issue and rerunning the live evaluation.

Gemini subsequently reported these updated results:

| Version | Avg input tokens | Avg output tokens | Cost / 1,000 questions | Avg latency | Good answers |
|---|---:|---:|---:|---:|---:|
| Baseline | 2,030 | 42 | ₹18.69 | 8.47 s | 15/15 |
| Improved | 242 | 31 | ₹3.12 | 1.63 s | 15/15 |

The reported reductions were 88.1% in average input tokens, 83.3% in estimated cost and 80.8% in latency. These are the latest figures reported by Google AI Studio in the conversation; they should remain supported by the saved raw JSON results and pricing assumptions in the repository.

## Note for final submission

Do not present the above as independently remeasured in this Markdown file. The figures are transcribed from the AI Studio conversation and should be checked against `results/results_baseline.json`, `results/results_improved.json` and `results/results_summary.json` before final submission.
