export const runtime = "nodejs";
import { NextResponse } from "next/server";
import { sendMail, APP_URL } from "@/lib/emailSender";
import { unsubToken } from "@/lib/newsletterToken";
import type { QueryDocumentSnapshot } from "firebase-admin/firestore";

// Weekly newsletter sender (UYR plan c6, 11 Dec 2026). Called only by Hermes after the admin
// approves the draft on Telegram (/resume_news_ok). Auth: Authorization: Bearer <NEWSLETTER_SECRET>.
// Body: { issue: "2026-W50", subject, html, mode: "test" | "send" | "count" }
//   test  -> one mail to the admin inbox (GMAIL_USER)
//   count -> how many subscribers would get it
//   send  -> up to BATCH subscribers (email_leads, status "subscribed") who have not had this issue yet;
//            returns { sent, remaining }. Hermes calls again until remaining is 0. Safe to repeat.

const BATCH = 150;

export async function POST(req: Request) {
  const secret = process.env.NEWSLETTER_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  if ((req.headers.get("authorization") || "") !== `Bearer ${secret}`)
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad" }, { status: 400 });
  }
  const issue = typeof b.issue === "string" ? b.issue.trim().slice(0, 20) : "";
  const subject = typeof b.subject === "string" ? b.subject.replace(/[\r\n]/g, " ").trim().slice(0, 150) : "";
  const html = typeof b.html === "string" ? b.html.slice(0, 60000) : "";
  const mode = b.mode === "send" || b.mode === "count" ? b.mode : "test";
  if (!/^\d{4}-W\d{2}$/.test(issue) || subject.length < 5 || html.length < 50)
    return NextResponse.json({ ok: false, error: "fields" }, { status: 400 });

  const footer = (email: string) => {
    const t = unsubToken(email);
    const link = `${APP_URL}/unsubscribe?e=${encodeURIComponent(email)}&t=${t}`;
    return `<div style="max-width:600px;margin:0 auto;padding:16px 24px;text-align:center;font:11px Arial,sans-serif;color:#9ca3af;">
You get this because you asked for resume tips on upgradeyourresume.com.<br>
<a href="${link}" style="color:#9ca3af;">Unsubscribe</a> (one click)</div>`;
  };

  if (mode === "test") {
    const admin = process.env.GMAIL_USER;
    if (!admin) return NextResponse.json({ ok: false, error: "no_admin" }, { status: 500 });
    await sendMail(admin, `[TEST] ${subject}`, html + footer(admin));
    return NextResponse.json({ ok: true, sent: 1 });
  }

  const { adminDb } = await import("@/lib/firebaseAdmin");
  const snap = await adminDb.collection("email_leads").where("status", "==", "subscribed").get();
  // One mail per address even if the person signed up twice.
  const byEmail = new Map<string, QueryDocumentSnapshot[]>();
  for (const d of snap.docs) {
    const e = String(d.get("email") || "").toLowerCase();
    if (!e) continue;
    byEmail.set(e, [...(byEmail.get(e) || []), d]);
  }
  const todo = [...byEmail.entries()].filter(([, docs]) => !docs.some((d) => d.get("lastIssue") === issue));
  if (mode === "count") return NextResponse.json({ ok: true, subscribers: byEmail.size, remaining: todo.length });

  let sent = 0;
  let failed = 0;
  for (const [email, docs] of todo.slice(0, BATCH)) {
    try {
      await sendMail(email, subject, html + footer(email));
      sent++;
      await Promise.all(docs.map((d) => d.ref.update({ lastIssue: issue, lastSentAt: new Date().toISOString() })));
    } catch {
      failed++;
    }
  }
  return NextResponse.json({ ok: true, sent, failed, remaining: Math.max(0, todo.length - sent - failed) });
}
