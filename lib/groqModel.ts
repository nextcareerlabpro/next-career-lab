// Picks a Groq text model that exists today (6 Dec 2026: llama-3.3-70b-versatile returned
// model_not_found). Asks Groq's /models once, caches the choice for 6 hours.
const PREFERRED = [
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "openai/gpt-oss-20b",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "llama-3.1-8b-instant",
];
let cached: { id: string; at: number } | null = null;

export async function groqTextModel(): Promise<string> {
  if (cached && Date.now() - cached.at < 6 * 3600 * 1000) return cached.id;
  try {
    const r = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: "Bearer " + process.env.GROQ_API_KEY },
    });
    const d = await r.json();
    const ids: string[] = (d?.data || []).map((m: { id: string }) => m.id);
    const pick =
      PREFERRED.find((p) => ids.includes(p)) ||
      ids.find((i) => /gpt-oss|llama|qwen|kimi/i.test(i) && !/guard|whisper|tts|prompt/i.test(i));
    if (pick) {
      cached = { id: pick, at: Date.now() };
      return pick;
    }
  } catch {}
  return PREFERRED[1];
}

export function resetGroqModel() {
  cached = null;
}
