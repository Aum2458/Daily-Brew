import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  answerBaseline,
  buildBaselineSystemPrompt,
  saveBaselineResults,
} from "../server/ai/baseline.ts";

test("Original Python starter is preserved verbatim in reference/baseline.py", () => {
  const refPath = path.resolve(process.cwd(), "reference", "baseline.py");
  assert.equal(fs.existsSync(refPath), true, "reference/baseline.py must exist");

  const source = fs.readFileSync(refPath, "utf-8");
  assert.ok(source.includes("def load_kb():"), "Must preserve load_kb()");
  assert.ok(source.includes("def call_llm(system, user):"), "Must preserve call_llm()");
  assert.ok(source.includes("raise NotImplementedError"), "Must preserve original starter stub");
  assert.ok(source.includes("def answer(question):"), "Must preserve answer()");
});

test("Runnable baseline.py connects Gemini, removes NotImplementedError, and loads all 18 KB records", () => {
  const pyPath = path.resolve(process.cwd(), "baseline.py");
  const source = fs.readFileSync(pyPath, "utf-8");

  assert.equal(source.includes("raise NotImplementedError"), false, "baseline.py must be connected to Gemini");
  assert.ok(source.includes("from google import genai"), "baseline.py must use the official Google Gemini Python SDK first");
  assert.ok(source.includes('GEMINI_MODEL = "gemini-3.5-flash-lite"'), "baseline.py must use the same model as TypeScript");
  assert.ok(source.includes("--question"), "baseline.py must support safe single-question execution");

  const kbOutput = execFileSync(
    "python3",
    [
      "-c",
      "import baseline, json; kb = baseline.load_kb(); print(json.dumps({'has_kb_001': 'kb-001' in kb, 'has_kb_018': 'kb-018' in kb, 'chars': len(kb)}))",
    ],
    { cwd: process.cwd(), encoding: "utf-8" }
  );
  const parsed = JSON.parse(kbOutput.trim()) as { has_kb_001: boolean; has_kb_018: boolean; chars: number };
  assert.equal(parsed.has_kb_001, true);
  assert.equal(parsed.has_kb_018, true);
  assert.ok(parsed.chars > 3000);
});

test("TypeScript baseline includes ALL 18 KB records in system prompt (no retrieval)", () => {
  const { systemPrompt, entries } = buildBaselineSystemPrompt();
  assert.equal(entries.length, 18, "Expected all 18 KB records to be loaded");

  assert.ok(
    systemPrompt.includes("You are Brew Buddy, the friendly assistant for Daily Brew coffee."),
    "System prompt must preserve original Brew Buddy instruction"
  );
  assert.ok(systemPrompt.includes("Never give medical advice."));

  for (const entry of entries) {
    assert.ok(
      systemPrompt.includes(`- id: ${entry.id}`),
      `Baseline system prompt must include every KB record (${entry.id})`
    );
  }
});

test("answerBaseline sends entire KB, records tokens & latency, and saves JSON cleanly", async () => {
  let capturedSystemPrompt = "";
  let capturedQuestion = "";

  const result = await answerBaseline("How do I make cold brew at home?", {
    caller: async (systemPrompt, userQuestion) => {
      capturedSystemPrompt = systemPrompt;
      capturedQuestion = userQuestion;
      return {
        answer: "Mix 1 part coarse-ground coffee with 8 parts cold water and steep 12–16 hours.",
        input_tokens: 912,
        output_tokens: 28,
        model: "gemini-4-hydrogen",
      };
    },
  });

  assert.equal(capturedQuestion, "How do I make cold brew at home?");
  assert.ok(capturedSystemPrompt.includes("- id: kb-001"));
  assert.ok(capturedSystemPrompt.includes("- id: kb-018"));
  assert.equal(result.kb_entries_sent, 18);
  assert.equal(result.input_tokens, 912);
  assert.equal(result.output_tokens, 28);
  assert.equal(typeof result.latency_s, "number");

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "daily-brew-baseline-"));
  try {
    const outFile = path.join(tempDir, "results_baseline.json");
    saveBaselineResults([result], outFile);
    const saved = JSON.parse(fs.readFileSync(outFile, "utf-8"));
    assert.equal(Array.isArray(saved), true);
    assert.equal(saved[0].input_tokens, 912);
    assert.equal(saved[0].kb_entries_sent, 18);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
