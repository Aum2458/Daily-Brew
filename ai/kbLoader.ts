import fs from "node:fs";
import path from "node:path";
import type { KbEntry } from "./types.ts";
import { DEFAULT_KB_DIR, validateKbDirectory } from "./kbValidator.ts";

/**
 * Formats KB entries into clean text blocks for sending inside LLM prompts.
 * Used both by the naive baseline (all entries) and the optimized chatbot (top retrieved entries).
 */
export function formatKbForPrompt(entries: KbEntry[]): string {
  return entries
    .map((entry) => `- id: ${entry.id}\n  topic: ${entry.topic}\n  text: ${entry.text}`)
    .join("\n");
}

/**
 * Reads all JSON files from /kb sorted alphabetically and joins their raw text,
 * matching the exact behavior of load_kb() in baseline.py.
 */
export function loadKbRaw(dirPath: string = DEFAULT_KB_DIR): string {
  if (!fs.existsSync(dirPath)) {
    return "";
  }
  const files = fs
    .readdirSync(dirPath)
    .filter((file) => file.endsWith(".json") && !file.startsWith("."))
    .sort();

  return files
    .map((file) => fs.readFileSync(path.join(dirPath, file), "utf-8").trim())
    .join("\n");
}

/**
 * Loads and validates all JSON KB entries from /kb.
 * Throws a clear error if strict=true and validation fails.
 */
export function loadKbEntries(dirPath: string = DEFAULT_KB_DIR, strict = false): KbEntry[] {
  const report = validateKbDirectory(dirPath);
  if (strict && !report.valid) {
    const summary = report.errors.map((e) => `[${e.code}] ${e.message}`).join("; ");
    throw new Error(`Knowledge base validation failed: ${summary}`);
  }
  return report.validEntries;
}
