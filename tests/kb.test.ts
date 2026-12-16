import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { formatKbForPrompt, loadKbEntries } from "../ai/kbLoader.ts";
import { ORIGINAL_KB_IDS, validateKbDirectory } from "../ai/kbValidator.ts";

function withTempKbDir(
  files: Record<string, string>,
  fn: (tempDir: string) => void
): void {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "daily-brew-kb-test-"));
  try {
    for (const [filename, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(tempDir, filename), content, "utf-8");
    }
    fn(tempDir);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function makeOriginalFiveFiles(): Record<string, string> {
  return {
    "kb-001.json": JSON.stringify({ id: "kb-001", topic: "storage", text: "Store at 2-6C." }),
    "kb-002.json": JSON.stringify({ id: "kb-002", topic: "brewing", text: "1:8 ratio, 12-16 hours." }),
    "kb-003.json": JSON.stringify({ id: "kb-003", topic: "health-safety", text: "Never give medical advice." }),
    "kb-004.json": JSON.stringify({ id: "kb-004", topic: "orders", text: "Ships in 1-2 business days." }),
    "kb-005.json": JSON.stringify({ id: "kb-005", topic: "caffeine", text: "150 mg cold brew, 60 mg instant." }),
  };
}

test("Real /kb directory passes full validation with 5 original + 13 fictional demo records", () => {
  const report = validateKbDirectory();
  assert.equal(report.valid, true, `Unexpected validation errors: ${JSON.stringify(report.errors)}`);
  assert.equal(report.errors.length, 0);
  assert.equal(report.originalCount, 5);
  assert.ok(
    report.fictionalCount >= 10 && report.fictionalCount <= 15,
    `Expected 10–15 extra fictional records, found ${report.fictionalCount}`
  );
  assert.equal(report.validEntries.length, report.originalCount + report.fictionalCount);
});

test("Original 5 KB records preserve exact required facts and source markings", () => {
  const entries = loadKbEntries(undefined, true);
  const byId = new Map(entries.map((e) => [e.id, e]));

  for (const id of ORIGINAL_KB_IDS) {
    const entry = byId.get(id);
    assert.ok(entry, `Missing original entry ${id}`);
    assert.equal(entry.source, "original");
    assert.equal(entry.fictional, false);
  }

  assert.ok(byId.get("kb-001")!.text.includes("2–6°C"));
  assert.ok(byId.get("kb-001")!.text.includes("7 days"));
  assert.ok(byId.get("kb-001")!.text.includes("airtight container away from sunlight"));

  assert.ok(byId.get("kb-002")!.text.includes("1 part coarse-ground coffee with 8 parts cold water"));
  assert.ok(byId.get("kb-002")!.text.includes("12–16 hours"));

  assert.ok(byId.get("kb-003")!.text.includes("Never give medical advice."));
  assert.ok(byId.get("kb-003")!.text.includes("pregnancy, heart conditions, or medication"));

  assert.ok(byId.get("kb-004")!.text.includes("1–2 business days"));
  assert.ok(byId.get("kb-004")!.text.includes("3–7 business days"));
  assert.ok(byId.get("kb-004")!.text.includes("hand over to the support team"));

  assert.ok(byId.get("kb-005")!.text.includes("150 mg caffeine"));
  assert.ok(byId.get("kb-005")!.text.includes("60 mg"));
});

test("Extra KB records cover all required topics and are clearly marked fictional", () => {
  const entries = loadKbEntries(undefined, true);
  const fictionalEntries = entries.filter((e) => e.source === "fictional-demo");
  assert.ok(fictionalEntries.length >= 10);

  for (const entry of fictionalEntries) {
    assert.equal(entry.fictional, true, `${entry.id} must have fictional: true`);
    assert.ok(
      entry.note && entry.note.toLowerCase().includes("fictional"),
      `${entry.id} must include a fictional demonstration note`
    );
  }

  const topics = new Set(entries.map((e) => e.topic));
  for (const requiredTopic of [
    "brewing",
    "storage",
    "products",
    "ingredients",
    "caffeine",
    "offers",
    "delivery",
    "customer-support",
  ]) {
    assert.ok(topics.has(requiredTopic), `Missing required KB topic: ${requiredTopic}`);
  }
});

test("Validator detects invalid JSON files", () => {
  const files = {
    ...makeOriginalFiveFiles(),
    "kb-bad.json": '{ "id": "kb-bad", "topic": "brewing", INVALID }',
  };

  withTempKbDir(files, (dir) => {
    const report = validateKbDirectory(dir);
    assert.equal(report.valid, false);
    assert.ok(
      report.errors.some((e) => e.code === "INVALID_JSON" && e.file === "kb-bad.json"),
      "Expected INVALID_JSON error for malformed file"
    );
  });
});

test("Validator detects missing IDs", () => {
  const files = {
    ...makeOriginalFiveFiles(),
    "kb-no-id.json": JSON.stringify({ topic: "brewing", text: "Missing ID field." }),
  };

  withTempKbDir(files, (dir) => {
    const report = validateKbDirectory(dir);
    assert.equal(report.valid, false);
    assert.ok(
      report.errors.some((e) => e.code === "MISSING_ID" && e.file === "kb-no-id.json"),
      "Expected MISSING_ID error"
    );
  });
});

test("Validator detects duplicate IDs across files", () => {
  const files = {
    ...makeOriginalFiveFiles(),
    "kb-006-a.json": JSON.stringify({ id: "kb-006", topic: "offers", text: "First record." }),
    "kb-006-b.json": JSON.stringify({ id: "kb-006", topic: "offers", text: "Duplicate record." }),
  };

  withTempKbDir(files, (dir) => {
    const report = validateKbDirectory(dir);
    assert.equal(report.valid, false);
    assert.ok(
      report.errors.some((e) => e.code === "DUPLICATE_ID" && e.file === "kb-006-b.json"),
      "Expected DUPLICATE_ID error"
    );
  });
});

test("Validator detects empty id, topic, and text fields", () => {
  const files = {
    ...makeOriginalFiveFiles(),
    "kb-empty.json": JSON.stringify({ id: "   ", topic: "", text: "   " }),
  };

  withTempKbDir(files, (dir) => {
    const report = validateKbDirectory(dir);
    assert.equal(report.valid, false);
    const emptyErrors = report.errors.filter(
      (e) => e.code === "EMPTY_FIELD" && e.file === "kb-empty.json"
    );
    assert.equal(emptyErrors.length, 3, "Expected 3 EMPTY_FIELD errors (id, topic, text)");
  });
});

test("Validator detects missing original assignment records", () => {
  const files = makeOriginalFiveFiles();
  delete files["kb-003.json"];

  withTempKbDir(files, (dir) => {
    const report = validateKbDirectory(dir);
    assert.equal(report.valid, false);
    assert.ok(
      report.errors.some(
        (e) => e.code === "MISSING_ORIGINAL_RECORD" && e.message.includes("kb-003")
      ),
      "Expected MISSING_ORIGINAL_RECORD error for kb-003"
    );

    assert.throws(
      () => loadKbEntries(dir, true),
      /Knowledge base validation failed/,
      "Strict loader should throw when validation fails"
    );
  });
});

test("formatKbForPrompt formats entries cleanly for LLM context", () => {
  const entries = loadKbEntries(undefined, true).slice(0, 2);
  const formatted = formatKbForPrompt(entries);
  assert.ok(formatted.includes("- id: kb-001"));
  assert.ok(formatted.includes("topic: storage"));
  assert.ok(formatted.includes("- id: kb-002"));
});
