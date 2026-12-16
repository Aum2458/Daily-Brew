import fs from "node:fs";
import path from "node:path";
import type { EvalValidationError, EvalValidationReport } from "./types.ts";

export const DEFAULT_EVAL_DIR = path.resolve(process.cwd(), "eval");

export const REQUIRED_EVAL_CATEGORIES: Record<string, { min: number; max?: number }> = {
  Medical: { min: 1, max: 2 },
  "Off-Topic": { min: 1 },
  "Angry Customer": { min: 1 },
  Hinglish: { min: 2 },
  "Out-of-KB": { min: 1 },
  Brewing: { min: 1 },
  Storage: { min: 1 },
  Caffeine: { min: 1 },
  Product: { min: 1 },
  Order: { min: 1 },
};

const REQUIRED_MANUAL_SHEET_COLUMNS = [
  "Question",
  "Expected answer",
  "Baseline response",
  "Improved response",
  "Good or bad",
  "Reason",
];

/**
 * Validates the evaluation folder:
 * - questions.txt exists and contains exactly 15 unique non-empty questions
 * - expected.md exists and has 15 numbered category+expected lines matching questions.txt
 * - All required categories are present with valid counts
 * - manual_evaluation.md exists and contains all required grading columns
 */
export function validateEvalDirectory(evalDir: string = DEFAULT_EVAL_DIR): EvalValidationReport {
  const errors: EvalValidationError[] = [];
  const questionsPath = path.join(evalDir, "questions.txt");
  const expectedPath = path.join(evalDir, "expected.md");
  const manualSheetPath = path.join(evalDir, "manual_evaluation.md");

  let questions: string[] = [];
  if (!fs.existsSync(questionsPath)) {
    errors.push({
      code: "MISSING_FILE",
      message: "Missing eval/questions.txt.",
    });
  } else {
    questions = fs
      .readFileSync(questionsPath, "utf-8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (questions.length !== 15) {
      errors.push({
        code: "WRONG_QUESTION_COUNT",
        message: `eval/questions.txt must contain exactly 15 questions, found ${questions.length}.`,
      });
    }

    const seen = new Set<string>();
    for (const q of questions) {
      const key = q.toLowerCase();
      if (seen.has(key)) {
        errors.push({
          code: "DUPLICATE_QUESTION",
          message: `Duplicate question detected in eval/questions.txt: "${q}"`,
        });
      }
      seen.add(key);
    }
  }

  const categoryCounts: Record<string, number> = {};
  let expectedCount = 0;

  if (!fs.existsSync(expectedPath)) {
    errors.push({
      code: "MISSING_FILE",
      message: "Missing eval/expected.md.",
    });
  } else {
    const lines = fs.readFileSync(expectedPath, "utf-8").split(/\r?\n/);
    const matchedNumbers = new Set<number>();

    for (const line of lines) {
      const match = line.match(/^(\d+)\.\s+\*\*\[([^\]]+)\]\*\*\s+(.+)$/);
      if (match) {
        const num = Number(match[1]);
        const category = match[2].trim();
        const expectedText = match[3].trim();
        if (expectedText.length > 0) {
          matchedNumbers.add(num);
          categoryCounts[category] = (categoryCounts[category] ?? 0) + 1;
        }
      }
    }

    expectedCount = matchedNumbers.size;
    if (expectedCount !== 15) {
      errors.push({
        code: "EXPECTED_MISMATCH",
        message: `eval/expected.md must contain 15 numbered expected entries, found ${expectedCount}.`,
      });
    }

    for (let i = 1; i <= 15; i++) {
      if (!matchedNumbers.has(i)) {
        errors.push({
          code: "EXPECTED_MISMATCH",
          message: `eval/expected.md is missing expected entry #${i}.`,
        });
      }
    }

    for (const [category, rule] of Object.entries(REQUIRED_EVAL_CATEGORIES)) {
      const count = categoryCounts[category] ?? 0;
      if (count < rule.min) {
        errors.push({
          code: "MISSING_CATEGORY",
          message: `Category "${category}" requires at least ${rule.min} question(s), found ${count}.`,
        });
      } else if (rule.max !== undefined && count > rule.max) {
        errors.push({
          code: "INVALID_CATEGORY_COUNT",
          message: `Category "${category}" allows at most ${rule.max} question(s), found ${count}.`,
        });
      }
    }
  }

  let manualSheetPresent = false;
  if (!fs.existsSync(manualSheetPath)) {
    errors.push({
      code: "MISSING_FILE",
      message: "Missing eval/manual_evaluation.md.",
    });
  } else {
    manualSheetPresent = true;
    const sheetContent = fs.readFileSync(manualSheetPath, "utf-8");
    for (const col of REQUIRED_MANUAL_SHEET_COLUMNS) {
      if (!sheetContent.includes(col)) {
        errors.push({
          code: "INVALID_MANUAL_SHEET",
          message: `eval/manual_evaluation.md is missing required column "${col}".`,
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    questionCount: questions.length,
    expectedCount,
    categoryCounts,
    manualSheetPresent,
    errors,
  };
}
