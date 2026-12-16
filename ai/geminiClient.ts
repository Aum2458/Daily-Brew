import { GoogleGenAI } from "@google/genai";

/**
 * Valid Gemini models configured for Daily Brew Part B.
 * Both Baseline and Improved Retrieval use the EXACT same provider and model
 * (EVAL_MODEL) so token, latency, and cost comparisons isolate retrieval gains fairly.
 */
export const GEMINI_MODELS = {
  EVAL_MODEL: "gemini-3.5-flash-lite",
  BASELINE_MODEL: "gemini-3.5-flash-lite",
  FAST_MODEL: "gemini-3.5-flash-lite",
  STANDARD_MODEL: "gemini-4-hydrogen",
} as const;

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedClient;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}
