import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: { absolute: "Privacy Policy | Upgrade Your Resume" },
  description: "How Upgrade Your Resume collects, uses and protects your data.",
  alternates: { canonical: "/privacy" },
};

const S = { h2: { fontSize: "20px", fontWeight: 700, margin: "28px 0 8px", color: "#111827" } as const };

export default function PrivacyPage() {
  return (
    <main style={{ maxWidth: "760px", margin: "0 auto", padding: "40px 20px 80px", lineHeight: 1.7, color: "#374151", fontSize: "16px" }}>
      <p><Link href="/" style={{ color: "#059669", fontWeight: 700, textDecoration: "none" }}>Upgrade Your Resume</Link></p>
      <h1 style={{ fontSize: "32px", fontWeight: 800, color: "#111827", margin: "12px 0 4px" }}>Privacy Policy</h1>
      <p style={{ color: "#6b7280" }}>Last updated: 6 December 2026</p>

      <p>Upgrade Your Resume (upgradeyourresume.com) helps job seekers check and improve their resumes. This page explains what data we collect, why, and your choices.</p>

      <h2 style={S.h2}>1. Data we collect</h2>
      <ul>
        <li><b>Account data:</b> when you sign in with Google we receive your name, email address and profile photo.</li>
        <li><b>Resume and job content:</b> resumes, job descriptions and text you upload or type into our tools.</li>
        <li><b>Plan and payment status:</b> your plan, expiry date and coupon or referral use. Card, UPI and bank details are handled by Razorpay; we never see or store them.</li>
        <li><b>Chat messages:</b> questions you send to our chat assistant, used only to answer them.</li>
        <li><b>Usage data:</b> pages visited and basic device information through Google Analytics cookies.</li>
      </ul>

      <h2 style={S.h2}>2. How we use it</h2>
      <ul>
        <li>To give you ATS scores, suggestions, resume and cover letter text, and other results you ask for.</li>
        <li>To run your account, plan, payments, coupons and referral rewards.</li>
        <li>To send service emails (for example your report or payment confirmation).</li>
        <li>To understand how the site is used and improve it.</li>
      </ul>
      <p>We do not sell your personal data. We do not use your resume content for advertising.</p>

      <h2 style={S.h2}>3. Services we use</h2>
      <ul>
        <li><b>Google Firebase</b> (sign-in and data storage)</li>
        <li><b>AI providers</b> (such as Groq) to process the text you submit and return results</li>
        <li><b>Razorpay</b> (payments)</li>
        <li><b>Google Analytics</b> (site usage statistics)</li>
        <li><b>Hostinger</b> (website hosting)</li>
      </ul>
      <p>Each provider handles data under its own privacy policy.</p>

      <h2 style={S.h2}>4. YouTube</h2>
      <p>We use the YouTube API Services only to upload our own videos to our own channel. We do not access, collect or store any data from your YouTube account. YouTube&apos;s use of data is covered by the{" "}
        <a href="https://policies.google.com/privacy" style={{ color: "#059669" }}>Google Privacy Policy</a> and the{" "}
        <a href="https://www.youtube.com/t/terms" style={{ color: "#059669" }}>YouTube Terms of Service</a>.</p>

      <h2 style={S.h2}>5. Keeping and deleting data</h2>
      <p>We keep account data while your account is active. You can ask us to delete your account and data at any time by emailing us; we will do it within 30 days, except records we must keep by law (such as payment records).</p>

      <h2 style={S.h2}>6. Security</h2>
      <p>Data is sent over HTTPS and stored with access controls. No system is perfectly secure, but we take reasonable steps to protect your information.</p>

      <h2 style={S.h2}>7. Children</h2>
      <p>Our service is meant for people aged 16 and above.</p>

      <h2 style={S.h2}>8. Changes</h2>
      <p>We may update this policy. The date at the top shows the latest version.</p>

      <h2 style={S.h2}>9. Contact</h2>
      <p>Questions or deletion requests: <b>nextcareerlab.pro@gmail.com</b></p>
    </main>
  );
}
