import crypto from "crypto";

// Unsubscribe link token = HMAC(email) with NEWSLETTER_SECRET, so a link can't be forged for someone else.
export function unsubToken(email: string): string {
  const key = process.env.NEWSLETTER_SECRET || "";
  if (!key) return "";
  return crypto.createHmac("sha256", key).update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}

export function tokenOk(email: string, token: string): boolean {
  const want = unsubToken(email);
  if (!want || !token || token.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(want), Buffer.from(token));
}
