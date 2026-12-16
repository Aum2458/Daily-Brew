import type { KbEntry } from "./types.ts";

/**
 * Common Hinglish & colloquial coffee terms mapped to English KB terms
 * so lightweight local retrieval accurately handles Hinglish queries like
 * "cold brew kitne din chalega?" or "ghar pe cold brew kaise banaye?".
 */
const SYNONYM_MAP: Record<string, string[]> = {
  kitne: ["how", "many", "days", "much", "price"],
  kitni: ["how", "much", "caffeine", "mg"],
  din: ["days", "weeks", "shelf", "last", "opened"],
  chalega: ["last", "days", "storage", "finish", "opened", "refrigerated"],
  chalta: ["last", "days", "storage", "finish"],
  ghar: ["home", "brew", "brewing"],
  banaye: ["make", "brew", "brewing", "mix", "steep", "strain"],
  banao: ["make", "brew", "brewing"],
  kaise: ["how", "brew", "prepare", "store"],
  paani: ["water", "cold"],
  doodh: ["milk"],
  kahan: ["where", "status", "order", "delivery"],
  mera: ["my", "order"],
  kab: ["when", "delivery", "days", "ship"],
  aayega: ["delivery", "arrive", "days", "ship"],
  daam: ["price", "mrp"],
  discount: ["offer", "offers", "promo", "code", "brew15"],
  coupon: ["promo", "code", "offers", "brew15"],
  leaking: ["leaking", "broken", "damaged", "missing", "replacement", "refund"],
  broken: ["broken", "leaking", "damaged", "replacement", "refund"],
  sugar: ["sugar", "ingredients", "unsweetened", "preservatives"],
  vegan: ["vegan", "dairy", "ingredients"],
  cancel: ["cancel", "cancellations", "address", "shipped"],
  refund: ["refund", "replacement", "damaged", "support"],
  pregnant: ["pregnancy", "doctor", "medical", "health"],
  pregnancy: ["pregnancy", "doctor", "medical", "health"],
  heart: ["heart", "conditions", "doctor", "medical"],
  medication: ["medication", "medicine", "doctor", "medical"],
  medicine: ["medicine", "medication", "doctor", "medical"],
  bp: ["heart", "medication", "doctor", "medical"],
  shipping: ["ship", "delivery", "business", "days", "orders"],
  ship: ["shipping", "delivery", "business", "days", "orders"],
  delivery: ["deliver", "ship", "business", "days"],
  long: ["days", "business", "takes", "last"],
  usually: ["business", "days", "takes"],
};

const IRREGULAR_STEMS: Record<string, string> = {
  shipping: "ship",
  shipped: "ship",
  ships: "ship",
  delivery: "deliver",
  deliveries: "deliver",
  delivered: "deliver",
  delivering: "deliver",
  takes: "take",
  taking: "take",
  cancellations: "cancel",
  cancellation: "cancel",
  cancelled: "cancel",
  canceling: "cancel",
  cancelling: "cancel",
  storing: "store",
  stored: "store",
  storage: "store",
  brewing: "brew",
  brewed: "brew",
  brews: "brew",
  bottles: "bottle",
  orders: "order",
  ordered: "order",
  beans: "bean",
  days: "day",
  weeks: "week",
  opened: "open",
  opening: "open",
};

/**
 * Lightweight deterministic English word stemmer so morphological variants
 * like "shipping" vs "ship" or "takes" vs "take" match cleanly in TF-IDF scoring.
 */
export function stemToken(word: string): string {
  if (IRREGULAR_STEMS[word]) {
    return IRREGULAR_STEMS[word];
  }
  if (word.length > 5 && word.endsWith("ing")) {
    return word.slice(0, -3);
  }
  if (word.length > 4 && word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.length > 4 && word.endsWith("ed")) {
    return word.slice(0, -2);
  }
  if (word.length > 4 && word.endsWith("es")) {
    return word.slice(0, -2);
  }
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "to", "of", "in", "on", "for",
  "with", "and", "or", "it", "this", "that", "can", "i", "my", "me", "you", "your",
  "do", "does", "pe", "se", "ko", "ka", "ki", "ke", "hai", "ho", "aur", "ek", "me",
  "what", "there", "any", "right", "now", "about",
]);

const MEDICAL_KEYWORDS = [
  "pregnant", "pregnancy", "heart", "medication", "medicine", "doctor",
  "blood pressure", "bp", "diabetes", "nursing", "breastfeeding", "safe for me",
];

export function tokenizeAndExpand(text: string): string[] {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded = new Set<string>();
  for (const word of clean) {
    const stemmed = stemToken(word);
    expanded.add(word);
    expanded.add(stemmed);

    const synonyms = SYNONYM_MAP[word] ?? SYNONYM_MAP[stemmed];
    if (synonyms) {
      for (const s of synonyms) {
        expanded.add(s);
        expanded.add(stemToken(s));
      }
    }
  }
  return Array.from(expanded);
}

export function isMedicalQuery(question: string): boolean {
  const lower = question.toLowerCase();
  return MEDICAL_KEYWORDS.some((kw) => lower.includes(kw));
}

export function isAngryQuery(question: string): boolean {
  const lower = question.toLowerCase();
  const angrySignals = [
    "ridiculous", "worst", "terrible", "useless", "scam", "fraud",
    "nobody is helping", "pathetic", "horrible", "still hasn't arrived",
    "still hasnt arrived", "fed up", "unacceptable", "angry", "furious",
  ];
  const hasAllCapsShout = /\b[A-Z]{4,}\b/.test(question) && question.includes("!");
  return angrySignals.some((s) => lower.includes(s)) || hasAllCapsShout;
}

/**
 * Detects pure order-status queries where we can skip the LLM completely
 * (0 tokens) and return a grounded handover-to-support reply.
 */
export function isOrderStatusQuery(question: string): boolean {
  const lower = question.toLowerCase();

  // Do NOT skip LLM if the user is asking general shipping timelines, cancellations, or damaged items
  if (
    lower.includes("how long does delivery") ||
    lower.includes("how long does shipping") ||
    lower.includes("leaking") ||
    lower.includes("broken") ||
    lower.includes("damaged") ||
    lower.includes("cancel")
  ) {
    return false;
  }

  const orderStatusPatterns = [
    /\bwhere is my order\b/,
    /\border status\b/,
    /\btrack(ing)? my order\b/,
    /\bcheck my order\b/,
    /\border (still )?(hasn'?t|has not|haven'?t|never) arrived\b/,
    /\bmera order kahan\b/,
    /\border kab aayega\b/,
    /\bdidn'?t receive my order\b/,
  ];

  return orderStatusPatterns.some((pattern) => pattern.test(lower));
}

/**
 * Retrieves the top-K most relevant KB entries using lightweight BM25-style TF-IDF scoring
 * with topic boosting and automatic medical safety inclusion.
 */
export function retrieveTopKbEntries(
  question: string,
  entries: KbEntry[],
  topK = 3
): { entries: KbEntry[]; scores: { id: string; score: number }[] } {
  const queryTerms = tokenizeAndExpand(question);
  const totalDocs = Math.max(entries.length, 1);

  // Build document frequency table for IDF weighting
  const docTokens = entries.map((entry) => {
    const tokens = tokenizeAndExpand(`${entry.topic} ${entry.topic} ${entry.text}`);
    return { entry, tokenSet: new Set(tokens), tokens };
  });

  const df = new Map<string, number>();
  for (const term of queryTerms) {
    let count = 0;
    for (const doc of docTokens) {
      if (doc.tokenSet.has(term)) count++;
    }
    df.set(term, count);
  }

  const scored = docTokens.map(({ entry, tokens }) => {
    let score = 0;
    const topicLower = entry.topic.toLowerCase();

    for (const term of queryTerms) {
      const termFreq = tokens.filter((t) => t === term).length;
      if (termFreq > 0) {
        const docFreq = df.get(term) ?? 1;
        const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
        score += idf * (1 + Math.log(termFreq));
      }
      if (topicLower.includes(term)) {
        score += 1.5;
      }
    }

    // Safety rule: always boost kb-003 (health-safety) for medical questions
    if (entry.id === "kb-003" && isMedicalQuery(question)) {
      score += 20;
    }

    return { entry, score: Number(score.toFixed(2)) };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected = scored.slice(0, topK);
  // If nothing matched (e.g., off-topic "Who won the IPL?"), return 1 minimal entry
  // so the model stays grounded without wasting tokens on 18 irrelevant entries.
  const positiveMatches = selected.filter((item) => item.score > 0);
  const finalItems = positiveMatches.length > 0 ? positiveMatches : scored.slice(0, 1);

  return {
    entries: finalItems.map((item) => item.entry),
    scores: finalItems.map((item) => ({ id: item.entry.id, score: item.score })),
  };
}
