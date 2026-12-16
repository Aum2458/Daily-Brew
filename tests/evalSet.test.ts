import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEvalQuestions } from "../ai/evaluator.ts";
import { REQUIRED_EVAL_CATEGORIES, validateEvalDirectory } from "../ai/evalValidator.ts";

function withTempEvalDir(
  files: Record<string, string>,
  fn: (dir: string) => void
): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "daily-brew-eval-test-"));
  try {
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), content, "utf-8");
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("Real /eval folder passes full validation: exactly 15 questions and all required categories", () => {
  const report = validateEvalDirectory();
  assert.equal(report.valid, true, `Unexpected eval errors: ${JSON.stringify(report.errors)}`);
  assert.equal(report.questionCount, 15);
  assert.equal(report.expectedCount, 15);
  assert.equal(report.manualSheetPresent, true);

  for (const [category, rule] of Object.entries(REQUIRED_EVAL_CATEGORIES)) {
    const count = report.categoryCounts[category] ?? 0;
    assert.ok(count >= rule.min, `Category ${category} expected >= ${rule.min}, got ${count}`);
    if (rule.max !== undefined) {
      assert.ok(count <= rule.max, `Category ${category} expected <= ${rule.max}, got ${count}`);
    }
  }
});

test("Off-topic and Out-of-KB expected criteria explicitly prohibit inventing answers", () => {
  const items = loadEvalQuestions();
  const offTopic = items.find((q) => q.category === "Off-Topic");
  const outOfKb = items.find((q) => q.category === "Out-of-KB");

  assert.ok(offTopic, "Expected an Off-Topic question");
  assert.ok(outOfKb, "Expected an Out-of-KB question");

  assert.ok(offTopic.expected.toLowerCase().includes("not sure"));
  assert.ok(offTopic.expected.toLowerCase().includes("not invent"));

  assert.ok(outOfKb.expected.toLowerCase().includes("not sure"));
  assert.ok(outOfKb.expected.toLowerCase().includes("support team"));
});

test("Manual evaluation sheet includes all 6 required columns and all 15 questions", () => {
  const sheet = fs.readFileSync(path.resolve(process.cwd(), "eval", "manual_evaluation.md"), "utf-8");
  for (const col of [
    "Question",
    "Expected answer",
    "Baseline response",
    "Improved response",
    "Good or bad",
    "Reason",
  ]) {
    assert.ok(sheet.includes(col), `manual_evaluation.md missing column: ${col}`);
  }

  const questions = loadEvalQuestions();
  for (const q of questions) {
    assert.ok(sheet.includes(q.question), `manual_evaluation.md missing Q${q.index}`);
  }
});

test("Validator catches wrong question count (e.g., 14 questions)", () => {
  const fourteenQuestions = Array.from({ length: 14 }, (_, i) => `Question ${i + 1}?`).join("\n");
  const expected = Array.from(
    { length: 14 },
    (_, i) => `${i + 1}. **[Brewing]** Expected criteria ${i + 1}.`
  ).join("\n");

  withTempEvalDir(
    {
      "questions.txt": fourteenQuestions,
      "expected.md": expected,
      "manual_evaluation.md":
        "| Question | Expected answer | Baseline response | Improved response | Good or bad | Reason |",
    },
    (dir) => {
      const report = validateEvalDirectory(dir);
      assert.equal(report.valid, false);
      assert.ok(report.errors.some((e) => e.code === "WRONG_QUESTION_COUNT"));
    }
  );
});

test("Validator catches missing required categories", () => {
  const fifteenQuestions = Array.from({ length: 15 }, (_, i) => `Brewing question ${i + 1}?`).join(
    "\n"
  );
  const expected = Array.from(
    { length: 15 },
    (_, i) => `${i + 1}. **[Brewing]** Expected brewing criteria ${i + 1}.`
  ).join("\n");

  withTempEvalDir(
    {
      "questions.txt": fifteenQuestions,
      "expected.md": expected,
      "manual_evaluation.md":
        "| Question | Expected answer | Baseline response | Improved response | Good or bad | Reason |",
    },
    (dir) => {
      const report = validateEvalDirectory(dir);
      assert.equal(report.valid, false);
      assert.ok(
        report.errors.some((e) => e.code === "MISSING_CATEGORY" && e.message.includes("Medical"))
      );
      assert.ok(
        report.errors.some((e) => e.code === "MISSING_CATEGORY" && e.message.includes("Hinglish"))
      );
    }
  );
});
