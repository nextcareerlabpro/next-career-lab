import { groqTextModel } from "@/lib/groqModel";
import { NextResponse } from "next/server";
import { CHAT_SYSTEM_PROMPT } from "@/lib/chatKnowledge";

// Chat C1 (6 Dec 2026): public AI support chat. Groq (same key as /api/ai), no login needed.
// Guard rails: per-IP rate limit, message size caps, short history, no logging of chat text.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > MAX_PER_WINDOW;
}

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) {
    return NextResponse.json({ reply: "Aap bahut jaldi messages bhej rahe hain. Thodi der baad try karein." }, { status: 429 });
  }
  let messages: Msg[] = [];
  try {
    const body = await req.json();
    messages = (Array.isArray(body.messages) ? body.messages : [])
      .filter((m: Msg) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-10)
      .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, 600) }));
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ error: "No message" }, { status: 400 });
  }
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ reply: "Chat abhi available nahi hai. Kripya thodi der baad try karein." }, { status: 503 });
  }
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.GROQ_API_KEY },
      body: JSON.stringify({
        model: await groqTextModel(),
        temperature: 0.3,
        max_tokens: 350,
        messages: [{ role: "system", content: CHAT_SYSTEM_PROMPT }, ...messages],
      }),
    });
    const d = await r.json();
    const reply = d?.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error(`groq ${r.status} ${String(d?.error?.code || d?.error?.type || "")}`.slice(0, 60));
    return NextResponse.json({ reply });
  } catch (e) {
    // 200 on purpose: Hostinger's proxy replaces 5xx bodies with its own page
    return NextResponse.json({
      reply: "Sorry, abhi jawab nahi de pa raha. Thodi der baad try karein.",
      code: e instanceof Error ? e.message : "error",
    });
  }
}
