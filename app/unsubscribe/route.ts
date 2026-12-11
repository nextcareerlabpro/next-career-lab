export const runtime = "nodejs";
import { tokenOk } from "@/lib/newsletterToken";

// One-click unsubscribe for the weekly tips newsletter (/unsubscribe?e=<email>&t=<token>).
// Without a valid link it shows how to unsubscribe by replying (the drip emails link here too).

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;background:#f0fdf4;font-family:Arial,sans-serif;"><div style="max-width:520px;margin:60px auto;background:#fff;border-radius:16px;padding:32px;box-shadow:0 4px 24px rgba(5,150,105,.1)">
<h1 style="font-size:22px;color:#065f46;margin:0 0 12px">${title}</h1><p style="color:#374151;font-size:15px;line-height:1.6">${body}</p>
<p><a href="https://upgradeyourresume.com" style="color:#059669">upgradeyourresume.com</a></p></div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );

export async function GET(req: Request) {
  const u = new URL(req.url);
  const email = (u.searchParams.get("e") || "").trim().toLowerCase().slice(0, 254);
  const t = (u.searchParams.get("t") || "").slice(0, 64);
  if (!email || !t || !tokenOk(email, t)) {
    return page(
      "Unsubscribe",
      "To stop our emails, use the Unsubscribe link at the bottom of the newsletter, or simply reply to any of our emails with the word <b>unsubscribe</b> and we will remove you within 24 hours."
    );
  }
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const snap = await adminDb.collection("email_leads").where("email", "==", email).get();
    await Promise.all(
      snap.docs.map((d) => d.ref.update({ status: "unsubscribed", unsubscribedAt: new Date().toISOString() }))
    );
  } catch {
    return page("Something went wrong", "Please reply to any of our emails with <b>unsubscribe</b> and we will remove you.", 500);
  }
  return page("You are unsubscribed", "You will not get the weekly resume tips email any more. Sorry to see you go!");
}
