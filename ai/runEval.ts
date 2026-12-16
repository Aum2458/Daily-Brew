import "dotenv/config";
import { runEvaluationSuite } from "./evaluator.ts";
import { GEMINI_MODELS, isGeminiConfigured } from "./geminiClient.ts";

async function main() {
  if (!isGeminiConfigured()) {
    console.error("GEMINI_API_KEY is not set. Add it to .env or Settings > Secrets before running eval.");
    process.exit(1);
  }

  const modeArg = (process.argv[2] ?? "both") as "baseline" | "optimized" | "both";
  console.log(
    `Running Part B evaluation (${modeArg}) across 15 questions using Google Gemini API (${GEMINI_MODELS.EVAL_MODEL})...`
  );

  const { summaryFile } = await runEvaluationSuite(modeArg);
  console.table([summaryFile.baseline, summaryFile.improved].filter(Boolean));
  console.log("Comparison:", JSON.stringify(summaryFile.comparison));
  console.log(
    "Saved: results/results_baseline.json, results/results_improved.json, results/results_summary.json"
  );
}

main().catch((err) => {
  console.error("Evaluation failed:", err);
  process.exit(1);
});
