import fs from "node:fs";
import path from "node:path";
import type { KbEntry, KbSource, KbValidationError, KbValidationReport } from "./types.ts";

/**
 * The five mandatory original KB IDs from the assignment PDF.
 */
export const ORIGINAL_KB_IDS = ["kb-001", "kb-002", "kb-003", "kb-004", "kb-005"] as const;

export const DEFAULT_KB_DIR = path.resolve(process.cwd(), "kb");

/**
 * Validates every JSON record in a knowledge-base directory.
 * Checks for:
 * 1. Invalid JSON syntax or non-object payloads
 * 2. Missing IDs
 * 3. Duplicate IDs across files
 * 4. Empty required fields (id, topic, text)
 * 5. Missing original assignment records (kb-001 through kb-005)
 */
export function validateKbDirectory(dirPath: string = DEFAULT_KB_DIR): KbValidationReport {
  const errors: KbValidationError[] = [];
  const validEntries: KbEntry[] = [];
  const seenIds = new Map<string, string>();

  if (!fs.existsSync(dirPath)) {
    for (const originalId of ORIGINAL_KB_IDS) {
      errors.push({
        file: "(directory)",
        code: "MISSING_ORIGINAL_RECORD",
        message: `Knowledge-base directory does not exist; missing original record ${originalId}.`,
      });
    }
    return {
      valid: false,
      directory: dirPath,
      totalFiles: 0,
      validEntries: [],
      errors,
      originalCount: 0,
      fictionalCount: 0,
      topics: [],
    };
  }

  const files = fs
    .readdirSync(dirPath)
    .filter((file) => file.endsWith(".json") && !file.startsWith("."))
    .sort();

  for (const filename of files) {
    const filePath = path.join(dirPath, filename);
    let parsed: unknown;

    // 1. Check for invalid JSON
    try {
      const rawContent = fs.readFileSync(filePath, "utf-8");
      parsed = JSON.parse(rawContent);
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Unknown JSON parse error";
      errors.push({
        file: filename,
        code: "INVALID_JSON",
        message: `Invalid JSON in ${filename}: ${reason}`,
      });
      continue;
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      errors.push({
        file: filename,
        code: "INVALID_JSON",
        message: `${filename} must contain a JSON object with id, topic, and text.`,
      });
      continue;
    }

    const record = parsed as Record<string, unknown>;
    let fileHasError = false;

    // 2. Check for missing ID
    if (record.id === undefined || record.id === null || typeof record.id !== "string") {
      errors.push({
        file: filename,
        code: "MISSING_ID",
        message: `Missing required string field "id" in ${filename}.`,
      });
      fileHasError = true;
    } else if (record.id.trim().length === 0) {
      // Empty ID string
      errors.push({
        file: filename,
        code: "EMPTY_FIELD",
        message: `Field "id" is empty in ${filename}.`,
      });
      fileHasError = true;
    }

    // 3. Check for empty topic or text fields
    if (typeof record.topic !== "string" || record.topic.trim().length === 0) {
      errors.push({
        file: filename,
        code: "EMPTY_FIELD",
        message: `Field "topic" is missing or empty in ${filename}.`,
      });
      fileHasError = true;
    }

    if (typeof record.text !== "string" || record.text.trim().length === 0) {
      errors.push({
        file: filename,
        code: "EMPTY_FIELD",
        message: `Field "text" is missing or empty in ${filename}.`,
      });
      fileHasError = true;
    }

    // 4. Check for duplicate IDs
    const normalizedId = typeof record.id === "string" ? record.id.trim() : "";
    if (normalizedId.length > 0) {
      const existingFile = seenIds.get(normalizedId);
      if (existingFile) {
        errors.push({
          file: filename,
          code: "DUPLICATE_ID",
          message: `Duplicate ID "${normalizedId}" in ${filename} (already defined in ${existingFile}).`,
        });
        fileHasError = true;
      } else {
        seenIds.set(normalizedId, filename);
      }
    }

    if (fileHasError) {
      continue;
    }

    const isOriginalId = (ORIGINAL_KB_IDS as readonly string[]).includes(normalizedId);
    const source: KbSource =
      record.source === "original" || (!record.source && isOriginalId)
        ? "original"
        : "fictional-demo";
    const fictional = typeof record.fictional === "boolean" ? record.fictional : source !== "original";

    validEntries.push({
      id: normalizedId,
      topic: (record.topic as string).trim(),
      text: (record.text as string).trim(),
      source,
      fictional,
      note: typeof record.note === "string" ? record.note.trim() : undefined,
      filename,
    });
  }

  // 5. Check that all 5 original assignment records are present
  const validIds = new Set(validEntries.map((entry) => entry.id));
  for (const originalId of ORIGINAL_KB_IDS) {
    if (!validIds.has(originalId)) {
      errors.push({
        file: "(kb)",
        code: "MISSING_ORIGINAL_RECORD",
        message: `Required original assignment record "${originalId}" is missing or invalid.`,
      });
    }
  }

  const topics = Array.from(new Set(validEntries.map((e) => e.topic))).sort();
  const originalCount = validEntries.filter((e) => e.source === "original").length;
  const fictionalCount = validEntries.filter((e) => e.source === "fictional-demo").length;

  return {
    valid: errors.length === 0,
    directory: dirPath,
    totalFiles: files.length,
    validEntries,
    errors,
    originalCount,
    fictionalCount,
    topics,
  };
}
