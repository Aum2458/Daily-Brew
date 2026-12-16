# baseline.py: Naive Brew Buddy baseline connected to Google Gemini.
# Sends the WHOLE knowledge base (/kb/*) on every question for an honest
# apples-to-apples comparison against the optimized TypeScript retrieval pipeline.
# Note: The untouched assignment starter with NotImplementedError is preserved
# verbatim in reference/baseline.py.

import argparse
import glob
import json
import os
import time
import urllib.error
import urllib.request

GEMINI_MODEL = "gemini-3.5-flash-lite"


def _load_dotenv_if_needed():
    """Loads .env key/value pairs into os.environ when GEMINI_API_KEY is not already set."""
    if os.environ.get("GEMINI_API_KEY") or not os.path.exists(".env"):
        return
    with open(".env", encoding="utf-8") as fh:
        for raw_line in fh:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


def load_kb():
    text = ""
    for path in sorted(glob.glob("kb/*")):
        with open(path, encoding="utf-8") as fh:
            text += fh.read() + "\n"
    return text


SYSTEM_PROMPT = """You are Brew Buddy, the friendly assistant for Daily Brew
coffee.
Answer ONLY using the knowledge base below. If the answer is not in it, say you
are not sure and offer to connect the customer to the support team.
Never give medical advice.

KNOWLEDGE BASE:
{kb}
"""


def _call_with_official_sdk(api_key, system, user):
    from google import genai

    client = genai.Client(api_key=api_key)

    # Prefer modern Interactions API when available in the installed google-genai SDK
    if hasattr(client, "interactions"):
        interaction = client.interactions.create(
            model=GEMINI_MODEL,
            input=user,
            system_instruction=system,
            store=False,
        )
        answer_text = (getattr(interaction, "output_text", None) or "").strip()
        usage = getattr(interaction, "usage", None)
        tok_in = int(getattr(usage, "total_input_tokens", 0) or 0)
        tok_out = int(getattr(usage, "total_output_tokens", 0) or 0) + int(
            getattr(usage, "total_thought_tokens", 0) or 0
        )
        return answer_text, tok_in, tok_out

    # Fallback to generate_content on older google-genai releases
    from google.genai import types

    resp = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=user,
        config=types.GenerateContentConfig(system_instruction=system),
    )
    answer_text = (getattr(resp, "text", None) or "").strip()
    usage = getattr(resp, "usage_metadata", None)
    tok_in = int(getattr(usage, "prompt_token_count", 0) or 0)
    tok_out = int(getattr(usage, "candidates_token_count", 0) or 0) + int(
        getattr(usage, "thoughts_token_count", 0) or 0
    )
    return answer_text, tok_in, tok_out


def _call_with_urllib_fallback(api_key, system, user):
    """Standard-library HTTPS call used automatically if google-genai is not installed."""
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{GEMINI_MODEL}:generateContent"
    )
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": user}]}],
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
            "User-Agent": "aistudio-build",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Gemini HTTP {exc.code}: {detail}") from exc

    candidates = body.get("candidates") or []
    parts = (
        candidates[0].get("content", {}).get("parts", [])
        if candidates and isinstance(candidates[0], dict)
        else []
    )
    answer_text = "".join(
        p.get("text", "") for p in parts if isinstance(p, dict)
    ).strip()
    usage = body.get("usageMetadata") or {}
    tok_in = int(usage.get("promptTokenCount") or 0)
    tok_out = int(usage.get("candidatesTokenCount") or 0) + int(
        usage.get("thoughtsTokenCount") or 0
    )
    return answer_text, tok_in, tok_out


def call_llm(system, user):
    """Calls Google Gemini using the official google-genai SDK first, falling back to
    built-in HTTPS (urllib) only if google-genai is not installed in Python.
    Returns: (answer_text, input_tokens, output_tokens).
    """
    _load_dotenv_if_needed()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Add it to your environment or .env file."
        )

    try:
        return _call_with_official_sdk(api_key, system, user)
    except ModuleNotFoundError:
        return _call_with_urllib_fallback(api_key, system, user)


def answer(question):
    kb = load_kb()
    start = time.time()
    text, tok_in, tok_out = call_llm(SYSTEM_PROMPT.format(kb=kb), question)
    return {
        "question": question,
        "answer": text,
        "input_tokens": tok_in,
        "output_tokens": tok_out,
        "latency_s": round(time.time() - start, 2),
        "model_used": GEMINI_MODEL,
        "provider": "Google Gemini API",
    }


def main():
    parser = argparse.ArgumentParser(
        description="Daily Brew Python Baseline (full KB on every request)."
    )
    parser.add_argument(
        "--question",
        type=str,
        default="",
        help="Run a single question without overwriting results/results_baseline.json.",
    )
    parser.add_argument(
        "--output",
        type=str,
        default="results/results_baseline.json",
        help="Output JSON path for full 15-question batch runs.",
    )
    args = parser.parse_args()

    if args.question.strip():
        result = answer(args.question.strip())
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return

    with open("eval/questions.txt", encoding="utf-8") as fh:
        questions = [q.strip() for q in fh if q.strip()]
    results = [answer(q) for q in questions]
    os.makedirs(os.path.dirname(args.output) or ".", exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as out_fh:
        json.dump(results, out_fh, indent=2, ensure_ascii=False)
    print("done:", len(results), "questions ->", args.output)


if __name__ == "__main__":
    main()
