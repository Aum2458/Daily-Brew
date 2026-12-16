import express from "express";
import fs from "node:fs";
import path from "node:path";
import { answerBaseline } from "../ai/baseline.ts";
import {
  loadEvalQuestions,
  loadSavedResults,
  runEvaluationSuite,
  summarizeBenchmark,
  updateSavedGrade,
} from "../ai/evaluator.ts";
import { validateEvalDirectory } from "../ai/evalValidator.ts";
import { GEMINI_MODELS, isGeminiConfigured } from "../ai/geminiClient.ts";
import { loadKbEntries } from "../ai/kbLoader.ts";
import { validateKbDirectory } from "../ai/kbValidator.ts";
import {
  answerOptimized,
  clearBrewBuddyCache,
  getBrewBuddyCacheSize,
} from "../ai/optimized.ts";
import {
  COST_FORMULA_TEXT,
  EXCHANGE_RATE_NOTE,
  MODEL_PRICING,
  PRICING_ASSUMPTION_DATE,
  USD_TO_INR,
} from "../ai/pricing.ts";
import { readCsvFile } from "../orders/csvParser.ts";
import { validatePartCCsvDirectory } from "../orders/csvValidator.ts";
import { DEFAULT_REFERENCE_DATE, SHIPMENT_AGE_APPROXIMATION_NOTE } from "../orders/delayDetector.ts";
import { getSharedOrderStore } from "../orders/orderStore.ts";
import type { SearchMode } from "../orders/types.ts";
import { loadAllProducts, loadOfferConfig, loadProductBySlug } from "../products/loader.ts";
import { checkSqliteSupport } from "./sqlite.ts";

const ALLOWED_SEARCH_MODES: readonly SearchMode[] = ["auto", "phone", "order_id", "awb"];
const TICKET_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9-]{1,64}$/;

function parseReferenceDateParam(raw: unknown): { value: string; error?: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { value: DEFAULT_REFERENCE_DATE };
  }
  if (typeof raw !== "string") {
    return { value: DEFAULT_REFERENCE_DATE, error: "Invalid referenceDate parameter." };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: DEFAULT_REFERENCE_DATE };
  }
  // Accept YYYY-MM-DD (normalize to midday so timezone offsets don't shift day boundaries)
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T12:00:00` : trimmed;
  if (Number.isNaN(Date.parse(normalized))) {
    return {
      value: DEFAULT_REFERENCE_DATE,
      error: "Invalid referenceDate format. Use YYYY-MM-DD or ISO-8601 datetime.",
    };
  }
  return { value: normalized };
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Gemini API quota limit reached (429). Wait a moment or check your key in Settings > Secrets.",
    };
  }
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message:
        "Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  return {
    status: 500,
    message: raw || "Unexpected error while calling Gemini API.",
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  const rootDir = process.cwd();

  router.get("/health", (_req, res) => {
    const sqlite = checkSqliteSupport();
    res.json({
      status: "ok",
      runtime: process.version,
      sqlite,
      geminiConfigured: isGeminiConfigured(),
      models: GEMINI_MODELS,
    });
  });

  // Part A summary & full JSON product endpoints
  router.get("/part-a/summary", (_req, res) => {
    const allProducts = loadAllProducts();
    const products = allProducts.map((p) => ({
      slug: p.slug,
      name: p.name,
      priceInr: p.priceInr,
      mrpInr: p.mrpInr,
    }));
    const offer = loadOfferConfig();
    res.json({ products, offer });
  });

  router.get("/part-a/products", (_req, res) => {
    const products = loadAllProducts();
    const offer = loadOfferConfig();
    res.json({ products, offer });
  });

  router.get("/part-a/products/:slug", (req, res) => {
    const slug = typeof req.params.slug === "string" ? req.params.slug.trim() : "";
    if (!PRODUCT_SLUG_PATTERN.test(slug)) {
      res.status(400).json({ error: "Invalid product slug." });
      return;
    }
    const product = loadProductBySlug(slug);
    if (!product) {
      res.status(404).json({ error: `Product "${slug}" not found.` });
      return;
    }
    res.json({ product, offer: loadOfferConfig() });
  });

  // Part B knowledge base & validation summary
  router.get("/part-b/summary", (_req, res) => {
    const validation = validateKbDirectory();
    const baselinePyExists = fs.existsSync(path.join(rootDir, "baseline.py"));
    res.json({
      kbCount: validation.validEntries.length,
      entries: validation.validEntries,
      validation: {
        valid: validation.valid,
        totalFiles: validation.totalFiles,
        originalCount: validation.originalCount,
        fictionalCount: validation.fictionalCount,
        topics: validation.topics,
        errors: validation.errors,
      },
      baselinePyExists,
      geminiConfigured: isGeminiConfigured(),
      cacheSize: getBrewBuddyCacheSize(),
      models: GEMINI_MODELS,
      pricing: {
        usdToInr: USD_TO_INR,
        models: MODEL_PRICING,
      },
    });
  });

  router.get("/part-b/kb", (_req, res) => {
    const entries = loadKbEntries();
    const validation = validateKbDirectory();
    res.json({ entries, validation });
  });

  // Part B live chat endpoint (supports baseline, optimized, or side-by-side compare)
  router.post("/part-b/chat", async (req, res) => {
    const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
    const mode = req.body?.mode as "baseline" | "optimized" | "compare" | undefined;

    if (!question) {
      res.status(400).json({ error: "Please enter a customer question." });
      return;
    }
    if (question.length > 600) {
      res.status(400).json({ error: "Question is too long (max 600 characters)." });
      return;
    }

    const selectedMode = mode ?? "compare";

    try {
      if (selectedMode === "baseline") {
        const baseline = await answerBaseline(question);
        res.json({ baseline, cacheSize: getBrewBuddyCacheSize() });
        return;
      }

      if (selectedMode === "optimized") {
        const optimized = await answerOptimized(question);
        res.json({ optimized, cacheSize: getBrewBuddyCacheSize() });
        return;
      }

      // Compare mode: run both Baseline and Optimized so user sees live savings side by side
      const [baseline, optimized] = await Promise.all([
        answerBaseline(question),
        answerOptimized(question),
      ]);
      res.json({ baseline, optimized, cacheSize: getBrewBuddyCacheSize() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  router.post("/part-b/cache/clear", (_req, res) => {
    clearBrewBuddyCache();
    res.json({ cleared: true, cacheSize: getBrewBuddyCacheSize() });
  });

  // Part B evaluation suite data, validation & saved results
  router.get("/part-b/eval", (_req, res) => {
    const questions = loadEvalQuestions();
    const baseline = loadSavedResults("baseline");
    const optimized = loadSavedResults("optimized");
    const validation = validateEvalDirectory();

    res.json({
      questions,
      baseline,
      optimized,
      validation,
      model: GEMINI_MODELS.EVAL_MODEL,
      provider: "Google Gemini API",
      summary: {
        baseline: summarizeBenchmark("Baseline", baseline),
        optimized: summarizeBenchmark("Mine (Optimized)", optimized),
      },
      pricing: {
        usdToInr: USD_TO_INR,
        pricingDate: PRICING_ASSUMPTION_DATE,
        exchangeRateNote: EXCHANGE_RATE_NOTE,
        formula: COST_FORMULA_TEXT,
        models: MODEL_PRICING,
      },
    });
  });

  // Run the real 15-question benchmark via Gemini API
  router.post("/part-b/eval/run", async (req, res) => {
    const target = (req.body?.target ?? "both") as "baseline" | "optimized" | "both";
    if (!["baseline", "optimized", "both"].includes(target)) {
      res.status(400).json({ error: "Invalid benchmark target." });
      return;
    }

    try {
      const { baseline, optimized } = await runEvaluationSuite(target);
      res.json({
        baseline,
        optimized,
        validation: validateEvalDirectory(),
        summary: {
          baseline: summarizeBenchmark("Baseline", baseline),
          optimized: summarizeBenchmark("Mine (Optimized)", optimized),
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Manual grading endpoint (marks good/bad + reason and syncs eval/manual_evaluation.md)
  router.post("/part-b/eval/grade", (req, res) => {
    const mode = req.body?.mode as "baseline" | "optimized";
    const index = Number(req.body?.index);
    const grade = req.body?.grade as "good" | "bad" | null;
    const reason = typeof req.body?.reason === "string" ? req.body.reason : undefined;

    if (!["baseline", "optimized"].includes(mode)) {
      res.status(400).json({ error: "Invalid mode." });
      return;
    }
    if (!Number.isInteger(index) || index < 0) {
      res.status(400).json({ error: "Invalid question index." });
      return;
    }
    if (grade !== "good" && grade !== "bad" && grade !== null) {
      res.status(400).json({ error: "Invalid grade value." });
      return;
    }

    try {
      updateSavedGrade(mode, index, grade, reason);
      const baseline = loadSavedResults("baseline");
      const optimized = loadSavedResults("optimized");
      res.json({
        baseline,
        optimized,
        summary: {
          baseline: summarizeBenchmark("Baseline", baseline),
          optimized: summarizeBenchmark("Mine (Optimized)", optimized),
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Failed to save grade." });
    }
  });

  // Part C dataset, CSV validation & SQLite index summary
  router.get("/part-c/summary", (req, res) => {
    const parsedDate = parseReferenceDateParam(req.query.referenceDate);
    if (parsedDate.error) {
      res.status(400).json({ error: parsedDate.error });
      return;
    }

    const validation = validatePartCCsvDirectory(undefined, { referenceDate: parsedDate.value });
    const orders = readCsvFile(path.join(rootDir, "data", "orders.csv"));
    const tickets = readCsvFile(path.join(rootDir, "data", "tickets.csv"));
    const sqlite = checkSqliteSupport();
    const store = getSharedOrderStore();
    const indexDiagnostics = store.getIndexDiagnostics();

    res.json({
      orderCount: orders.length,
      ticketCount: tickets.length,
      sampleOrders: orders.slice(0, 8),
      sampleTickets: tickets.slice(0, 8),
      validation,
      sqlite,
      indexDiagnostics,
      defaultReferenceDate: DEFAULT_REFERENCE_DATE,
    });
  });

  // Part C indexed search by phone, order ID, or AWB (returns all customer orders newest-first)
  router.get("/part-c/search", (req, res) => {
    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const rawMode = typeof req.query.mode === "string" ? req.query.mode.trim() : "auto";
    const parsedDate = parseReferenceDateParam(req.query.referenceDate);

    if (parsedDate.error) {
      res.status(400).json({ error: parsedDate.error });
      return;
    }
    if (!rawQuery) {
      res.status(400).json({ error: "Enter a customer phone number, order ID, or AWB to search." });
      return;
    }
    if (rawQuery.length > 100) {
      res.status(400).json({ error: "Search query is too long (max 100 characters)." });
      return;
    }
    if (!(ALLOWED_SEARCH_MODES as readonly string[]).includes(rawMode)) {
      res.status(400).json({ error: "Invalid search mode. Use auto, phone, order_id, or awb." });
      return;
    }

    const store = getSharedOrderStore();
    const result = store.searchOrders(rawQuery, rawMode as SearchMode, parsedDate.value);
    res.json(result);
  });

  // Part C open support tickets with latest order, suggested/editable reply & flags
  router.get("/part-c/tickets", (req, res) => {
    const parsedDate = parseReferenceDateParam(req.query.referenceDate);
    if (parsedDate.error) {
      res.status(400).json({ error: parsedDate.error });
      return;
    }

    const store = getSharedOrderStore();
    const tickets = store.getOpenTickets(parsedDate.value);
    const delayedLatestCount = tickets.filter((t) => t.hasDelayedLatestOrder).length;
    const multiTicketPhones = new Set(
      tickets.filter((t) => t.hasMultipleOpenTickets).map((t) => t.customer_phone)
    );
    const flaggedCount = tickets.filter(
      (t) => t.hasDelayedLatestOrder || t.hasAnyDelayedOrder || t.hasMultipleOpenTickets
    ).length;

    res.json({
      referenceDate: parsedDate.value,
      totalOpen: tickets.length,
      delayedLatestCount,
      multiTicketCustomerCount: multiTicketPhones.size,
      flaggedCount,
      shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
      tickets,
    });
  });

  // Part C delayed shipped orders (>7 days, still shipped) — returns all by default with optional ?q= and ?limit=
  router.get("/part-c/delayed", (req, res) => {
    const parsedDate = parseReferenceDateParam(req.query.referenceDate);
    if (parsedDate.error) {
      res.status(400).json({ error: parsedDate.error });
      return;
    }

    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (rawQuery.length > 100) {
      res.status(400).json({ error: "Filter query is too long (max 100 characters)." });
      return;
    }

    let limit: number | undefined;
    if (req.query.limit !== undefined && req.query.limit !== "") {
      const rawLimit = String(req.query.limit).trim();
      const parsedLimit = Number(rawLimit);
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 5000) {
        res.status(400).json({ error: "Invalid limit parameter. Provide an integer between 1 and 5000." });
        return;
      }
      limit = parsedLimit;
    }

    const store = getSharedOrderStore();
    const allDelayed = store.getDelayedShippedOrders(parsedDate.value);
    const orders =
      rawQuery || limit !== undefined
        ? store.getDelayedShippedOrders(parsedDate.value, { query: rawQuery, limit })
        : allDelayed;

    res.json({
      referenceDate: parsedDate.value,
      totalDelayed: allDelayed.length,
      count: orders.length,
      shipmentAgeNote: SHIPMENT_AGE_APPROXIMATION_NOTE,
      orders,
    });
  });

  // Part C save employee-edited reply draft (draft only — never sends to customer)
  router.put("/part-c/tickets/:ticketId/draft", (req, res) => {
    const ticketId = typeof req.params.ticketId === "string" ? req.params.ticketId.trim() : "";
    const draftText = typeof req.body?.draftText === "string" ? req.body.draftText : "";

    if (!TICKET_ID_PATTERN.test(ticketId)) {
      res.status(400).json({ error: "Invalid ticket ID format." });
      return;
    }
    if (!draftText.trim()) {
      res.status(400).json({ error: "Reply draft cannot be empty." });
      return;
    }
    if (draftText.trim().length > 2000) {
      res.status(400).json({ error: "Reply draft must be 2,000 characters or fewer." });
      return;
    }

    try {
      const store = getSharedOrderStore();
      const draft = store.saveTicketReplyDraft(ticketId, draftText);
      res.json({
        draft,
        deliveryState: "draft_only",
        notice: "Saved as local draft only. No message was sent to the customer.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save draft.";
      const status = message.includes("not found") ? 404 : 400;
      res.status(status).json({ error: message });
    }
  });

  // Part C clear saved draft and revert to suggested template
  router.delete("/part-c/tickets/:ticketId/draft", (req, res) => {
    const ticketId = typeof req.params.ticketId === "string" ? req.params.ticketId.trim() : "";
    if (!TICKET_ID_PATTERN.test(ticketId)) {
      res.status(400).json({ error: "Invalid ticket ID format." });
      return;
    }

    const store = getSharedOrderStore();
    const cleared = store.clearTicketReplyDraft(ticketId);
    res.json({ cleared, ticketId });
  });

  return router;
}
