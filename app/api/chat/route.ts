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
const LANG_RULE: Record<string, string> = {
  en: "\nLANGUAGE: The user chose English. Reply in English (switch only if they clearly write in another language).",
  hinglish: "\nLANGUAGE: The user chose Hinglish. Reply in Hinglish (Hindi words in Roman letters, mixed with English).",
  hi: "\nLANGUAGE: The user chose Hindi. Reply in Hindi (Devanagari script); keep tool names and prices in English.",
};

// Live offers from the admin Coupon Management (Firestore "coupons"), cached 10 min.
// Codes starting with "PVT" are private (influencer/partner) and are never shown by the chat.
let offers: { text: string; at: number } | null = null;
async function offersText(): Promise<string> {
  if (offers && Date.now() - offers.at < 10 * 60 * 1000) return offers.text;
  let text = "No public coupon is active right now.";
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const snap = await adminDb.collection("coupons").where("active", "==", true).get();
    const now = new Date();
    const lines = snap.docs
      .map((d) => d.data())
      .filter((c) => c.code && !String(c.code).toUpperCase().startsWith("PVT"))
      .filter((c) => !c.validTill || new Date(c.validTill) >= now)
      .filter((c) => !(c.usageLimit > 0 && (c.usedCount || 0) >= c.usageLimit))
      .slice(0, 8)
      .map((c) => {
        const val = c.type === "percent" ? `${c.value}% off` : `Rs ${c.value} off`;
        const till = c.validTill ? ` (valid till ${new Date(c.validTill).toDateString().slice(4)})` : "";
        return `- Code ${String(c.code).toUpperCase()}: ${val} on Pro plans${till}. Apply it on the billing tab at checkout.`;
      });
    if (lines.length) text = lines.join("\n");
  } catch {}
  offers = { text, at: Date.now() };
  return text;
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) {
    return NextResponse.json({ reply: "Aap bahut jaldi messages bhej rahe hain. Thodi der baad try karein." }, { status: 429 });
  }
  let messages: Msg[] = [];
  let lang = "en";
  try {
    const body = await req.json();
    if (["en", "hinglish", "hi"].includes(body.lang)) lang = body.lang;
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
        messages: [{ role: "system", content: CHAT_SYSTEM_PROMPT + LANG_RULE[lang] + "\nCURRENT OFFERS (when users ask about price, discount, coupon or offers, list EVERY offer below, one bullet each, so they can pick the best; never make up others):\n" + (await offersText()) }, ...messages],
      }),
    });
    const d = await r.json();
    const reply = d?.choices?.[0]?.message?.content?.replace(/\*\*|__|^#+\s*/gm, "").trim();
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
