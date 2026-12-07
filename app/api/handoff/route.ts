import { NextResponse } from "next/server";
import { sendMail, transporter, FROM } from "@/lib/emailSender";

// Chat C2 (7 Dec 2026): "Talk to a human" + email capture from the chat widget.
// kind "human": name + email + question -> Firestore support_requests -> Telegram (if UYR_TG_BOT_TOKEN
//   and UYR_TG_CHAT_ID are set in Hostinger env) else an email to the admin inbox (Reply-To = user).
// kind "tips": email (+ consent) -> Firestore email_leads -> welcome email to the user.
// Guard rails: per-IP limit, length caps, honeypot field, nothing logged.

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > MAX_PER_WINDOW;
}

const EMAIL_RE = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i;
const clean = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function telegram(text: string): Promise<boolean> {
  const token = process.env.UYR_TG_BOT_TOKEN;
  const chat = process.env.UYR_TG_CHAT_ID;
  if (!token || !chat) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

async function save(col: string, data: Record<string, unknown>): Promise<string> {
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const ref = await adminDb.collection(col).add({ ...data, createdAt: new Date().toISOString() });
    return ref.id;
  } catch {
    return "";
  }
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad" }, { status: 400 });
  }
  if (clean(b.website, 10)) return NextResponse.json({ ok: true }); // honeypot: bots fill it
  if (limited(ip)) return NextResponse.json({ ok: false, error: "limit" }, { status: 429 });

  const kind = b.kind === "tips" ? "tips" : "human";
  const email = clean(b.email, 254).toLowerCase();
  const name = clean(b.name, 80);
  const question = clean(b.question, 1000);
  const lang = ["en", "hinglish", "hi"].includes(String(b.lang)) ? String(b.lang) : "en";
  const page = clean(b.page, 200);
  if (!EMAIL_RE.test(email)) return NextResponse.json({ ok: false, error: "email" }, { status: 400 });

  if (kind === "tips") {
    if (b.consent !== true) return NextResponse.json({ ok: false, error: "consent" }, { status: 400 });
    const id = await save("email_leads", { email, lang, source: "chat", page, consent: true, status: "subscribed" });
    try {
      await sendMail(
        email,
        "Your free resume tips from Upgrade Your Resume",
        `<p>Hi,</p><p>Thanks for signing up. You'll get short resume and ATS tips from us (about once a week).</p>
<p>Start here: check your resume's ATS score free at <a href="https://upgradeyourresume.com/ats-resume-checker">upgradeyourresume.com/ats-resume-checker</a>.</p>
<p>Don't want these emails? Just reply "unsubscribe".</p><p>Team Upgrade Your Resume</p>`
      );
    } catch {}
    return NextResponse.json({ ok: !!id });
  }

  if (name.length < 2 || question.length < 5) return NextResponse.json({ ok: false, error: "fields" }, { status: 400 });
  const id = await save("support_requests", { name, email, question, lang, page, status: "new" });
  const msg = `🙋 Talk to a human (website chat)\nName: ${name}\nEmail: ${email}\nLang: ${lang}\nPage: ${page || "-"}\n\n${question}\n\nReply by email to ${email}`;
  let delivered = await telegram(msg);
  if (!delivered && process.env.GMAIL_USER) {
    try {
      await transporter.sendMail({
        from: FROM,
        to: process.env.GMAIL_USER,
        replyTo: email,
        subject: `Chat: ${name} needs help`,
        html: `<pre style="font:14px sans-serif;white-space:pre-wrap">${esc(msg)}</pre>`,
      });
      delivered = true;
    } catch {}
  }
  if (!delivered && !id) return NextResponse.json({ ok: false, error: "down" });
  try {
    await sendMail(
      email,
      "We got your question - Upgrade Your Resume",
      `<p>Hi ${esc(name)},</p><p>Thanks for writing to us. A real person from our team will reply to this email within 24 hours.</p>
<p><b>Your question:</b><br>${esc(question)}</p><p>Team Upgrade Your Resume</p>`
    );
  } catch {}
  return NextResponse.json({ ok: true });
}
