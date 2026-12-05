"use client";

import React, { useEffect, useRef, useState } from "react";
import LandingPage from "./LandingPage";
import { auth, db, provider } from "./firebase";
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

type TabType = "ats" | "resume" | "cover" | "linkedin" | "templates" | "jdanalyzer" | "billing" | "help" | "dashboard" | "interview";

// ─── Score Share Card Generator ─────────────────────────────────────────────
function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

async function generateScoreCard(score: number, matched: string[], missing: string[]): Promise<Blob> {
  const S = 1080; const DPR = 2;
  const cv = document.createElement("canvas");
  cv.width = S * DPR; cv.height = S * DPR;
  const ctx = cv.getContext("2d")!;
  ctx.scale(DPR, DPR);
  const W = S, H = S;

  const isStrong   = score >= 70;
  const isMod      = score >= 40 && score < 70;
  const scoreColor = isStrong ? "#10b981" : isMod ? "#f97316" : "#ef4444";
  const scoreGlow  = isStrong ? "rgba(16,185,129," : isMod ? "rgba(249,115,22," : "rgba(239,68,68,";

  // ── Background ─────────────────────────────────────────────────────────────
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0,   "#070d1a");
  bgGrad.addColorStop(0.5, "#0f172a");
  bgGrad.addColorStop(1,   "#091a12");
  ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, W, H);

  // ambient glows
  const g1 = ctx.createRadialGradient(W * 0.75, H * 0.25, 0, W * 0.75, H * 0.25, 460);
  g1.addColorStop(0, scoreGlow + "0.18)"); g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.2, H * 0.8, 0, W * 0.2, H * 0.8, 340);
  g2.addColorStop(0, "rgba(59,130,246,0.12)"); g2.addColorStop(1, "transparent");
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

  // decorative grid dots (subtle)
  ctx.fillStyle = "rgba(255,255,255,0.025)";
  for (let x = 40; x < W; x += 60) for (let y = 40; y < H; y += 60) {
    ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  // ── Top accent bar ──────────────────────────────────────────────────────────
  const topBar = ctx.createLinearGradient(0, 0, W, 0);
  topBar.addColorStop(0, "#059669"); topBar.addColorStop(0.5, "#10b981"); topBar.addColorStop(1, "#3b82f6");
  ctx.fillStyle = topBar; ctx.fillRect(0, 0, W, 7);

  // ── Brand header ────────────────────────────────────────────────────────────
  // Logo circle
  const lcx = 64, lcy = 66, lr = 26;
  const lcg = ctx.createRadialGradient(lcx - 8, lcy - 8, 0, lcx, lcy, lr);
  lcg.addColorStop(0, "#10b981"); lcg.addColorStop(1, "#059669");
  ctx.fillStyle = lcg; ctx.beginPath(); ctx.arc(lcx, lcy, lr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = "bold 28px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("U", lcx, lcy + 1);

  // Brand name
  ctx.textAlign = "left"; ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 36px system-ui";
  ctx.fillText("Upgrade Your Resume", 102, 49);
  ctx.fillStyle = "rgba(74,222,128,0.85)"; ctx.font = "500 21px system-ui";
  ctx.fillText("AI-Powered Career Suite", 103, 90);

  // URL badge (top right)
  rrPath(ctx, W - 338, 46, 298, 42, 21);
  ctx.fillStyle = "rgba(5,150,105,0.18)"; ctx.fill();
  ctx.strokeStyle = "rgba(16,185,129,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = "#4ade80"; ctx.font = "500 20px system-ui";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("upgradeyourresume.com", W - 189, 67);

  // Thin separator line
  const sep = ctx.createLinearGradient(0, 0, W, 0);
  sep.addColorStop(0, "transparent"); sep.addColorStop(0.15, "#10b981");
  sep.addColorStop(0.85, "rgba(16,185,129,0.4)"); sep.addColorStop(1, "transparent");
  ctx.strokeStyle = sep; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(60, 128); ctx.lineTo(W - 60, 128); ctx.stroke();

  // "ATS SCORE REPORT" caption
  ctx.textAlign = "left"; ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(74,222,128,0.6)"; ctx.font = "600 18px system-ui";
  ctx.fillText("A T S   S C O R E   R E P O R T", 62, 142);

  // ── Central score ring ───────────────────────────────────────────────────────
  const cx = W / 2, cy = 430, R = 188;

  // outer glow
  const og = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.45);
  og.addColorStop(0, scoreGlow + "0.25)"); og.addColorStop(1, "transparent");
  ctx.fillStyle = og; ctx.beginPath(); ctx.arc(cx, cy, R * 1.45, 0, Math.PI * 2); ctx.fill();

  // ring backing plate
  const rg = ctx.createRadialGradient(cx - 50, cy - 70, 0, cx, cy, R);
  rg.addColorStop(0, "#1a2744"); rg.addColorStop(1, "#0d1520");
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

  // track
  ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(cx, cy, R - 7, 0, Math.PI * 2); ctx.stroke();

  // score arc (with gradient stroke via shadow trick)
  const arcStart = -Math.PI / 2;
  const arcEnd   = arcStart + (score / 100) * Math.PI * 2;
  // glowing trail
  ctx.save();
  ctx.shadowColor = scoreColor; ctx.shadowBlur = 24;
  ctx.strokeStyle = scoreColor; ctx.lineWidth = 14; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(cx, cy, R - 7, arcStart, arcEnd); ctx.stroke();
  ctx.restore();

  // arc end dot
  const dotX = cx + (R - 7) * Math.cos(arcEnd);
  const dotY = cy + (R - 7) * Math.sin(arcEnd);
  ctx.save(); ctx.shadowColor = scoreColor; ctx.shadowBlur = 20;
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(dotX, dotY, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // score number
  ctx.save(); ctx.shadowColor = scoreColor; ctx.shadowBlur = 40;
  const fontSize = score === 100 ? 108 : 124;
  ctx.fillStyle = "#ffffff"; ctx.font = `800 ${fontSize}px system-ui`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(`${score}%`, cx, cy - 14);
  ctx.restore();

  // "ATS SCORE" under number
  ctx.fillStyle = "rgba(148,163,184,0.85)"; ctx.font = "600 22px system-ui";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("ATS MATCH SCORE", cx, cy + 72);

  // status badge
  const statusText = isStrong ? "✅  STRONG MATCH" : isMod ? "⚡  MODERATE MATCH" : "⚠️  NEEDS IMPROVEMENT";
  const bW = 340, bH = 56, bX = cx - bW / 2, bY = cy + R + 20;
  rrPath(ctx, bX, bY, bW, bH, 28);
  ctx.fillStyle = scoreGlow + "0.2)"; ctx.fill();
  ctx.strokeStyle = scoreGlow + "0.45)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save(); ctx.shadowColor = scoreColor; ctx.shadowBlur = 12;
  ctx.fillStyle = scoreColor; ctx.font = "bold 24px system-ui";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(statusText, cx, bY + 28);
  ctx.restore();

  // ── Stats strip ─────────────────────────────────────────────────────────────
  const sY = 730;
  const sepL = ctx.createLinearGradient(0, 0, W, 0);
  sepL.addColorStop(0, "transparent"); sepL.addColorStop(0.1, "rgba(71,85,105,0.6)");
  sepL.addColorStop(0.9, "rgba(71,85,105,0.6)"); sepL.addColorStop(1, "transparent");
  ctx.strokeStyle = sepL; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(60, sY - 18); ctx.lineTo(W - 60, sY - 18); ctx.stroke();

  const stats = [
    { icon: "✅", val: String(matched.length), label: "Keywords Matched" },
    { icon: "📌", val: String(missing.length),  label: "Keywords Missing"  },
    { icon: "📅", val: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }), label: "Report Date" },
  ];
  const colW = (W - 120) / 3;
  stats.forEach((st, i) => {
    const scx = 60 + i * colW + colW / 2;
    // icon
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    ctx.font = "32px system-ui"; ctx.fillStyle = "#fff";
    ctx.fillText(st.icon, scx, sY);
    // value
    ctx.save(); ctx.shadowColor = scoreColor; ctx.shadowBlur = 10;
    ctx.fillStyle = scoreColor; ctx.font = "bold 40px system-ui";
    ctx.fillText(st.val, scx, sY + 44); ctx.restore();
    // label
    ctx.fillStyle = "rgba(148,163,184,0.8)"; ctx.font = "20px system-ui";
    ctx.fillText(st.label, scx, sY + 96);
    // vertical divider between cols
    if (i < 2) {
      ctx.strokeStyle = "rgba(71,85,105,0.5)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(60 + (i + 1) * colW, sY); ctx.lineTo(60 + (i + 1) * colW, sY + 122); ctx.stroke();
    }
  });

  // ── Bottom quote + CTA ───────────────────────────────────────────────────────
  const qY = 912;
  // quote bg pill
  rrPath(ctx, 60, qY - 18, W - 120, 52, 26);
  ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "italic 500 26px Georgia, 'Times New Roman', serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText('"Is your resume passing the ATS filter? Find out free!"', W / 2, qY + 8);

  // CTA link
  ctx.fillStyle = "#4ade80"; ctx.font = "600 24px system-ui";
  ctx.fillText("→  upgradeyourresume.com", W / 2, qY + 52);

  // ── Bottom bar ───────────────────────────────────────────────────────────────
  const botBar = ctx.createLinearGradient(0, 0, W, 0);
  botBar.addColorStop(0, "#059669"); botBar.addColorStop(0.5, "#10b981"); botBar.addColorStop(1, "#3b82f6");
  ctx.fillStyle = botBar; ctx.fillRect(0, H - 7, W, 7);

  return new Promise<Blob>((resolve, reject) =>
    cv.toBlob(b => b ? resolve(b) : reject(new Error("Canvas toBlob failed")), "image/png", 0.95)
  );
}
// ─────────────────────────────────────────────────────────────────────────────

function BlurWrap({ blurred, onUpgrade, children }: { blurred: boolean; onUpgrade: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: "relative", borderRadius: "10px", overflow: "hidden" }}>
      <div style={{ filter: blurred ? "blur(7px)" : "none", userSelect: blurred ? "none" : "auto", pointerEvents: blurred ? "none" : "auto", transition: "filter 0.35s ease" }}>
        {children}
      </div>
      {blurred && (
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.45)", backdropFilter: "blur(3px)", borderRadius: "10px", padding: "20px", textAlign: "center" }}>
          <div style={{ fontSize: "32px", marginBottom: "10px" }}>🔒</div>
          <p style={{ fontSize: "15px", fontWeight: 700, color: "#111827", margin: "0 0 6px" }}>Upgrade to Pro to unlock this output</p>
          <p style={{ fontSize: "13px", color: "#6b7280", margin: "0 0 18px" }}>Your result was generated — upgrade to read it in full</p>
          <button onClick={onUpgrade} style={{ background: "linear-gradient(135deg,#059669,#047857)", color: "#fff", border: "none", borderRadius: "10px", padding: "11px 28px", fontSize: "14px", fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 14px rgba(5,150,105,0.35)" }}>
            Upgrade to Pro →
          </button>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  const [tab, setTab] = useState<TabType>("ats");
  function switchTab(t: TabType) { setTab(t); sessionStorage.setItem("ncl_tab", t); }
  const [user, setUser] = useState<any>(null);
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const [scansUsed, setScansUsed] = useState(0);
  const [scanLimit] = useState(3);
  const [jdAnalysesUsed, setJdAnalysesUsed] = useState(0);
  const [memberSince, setMemberSince] = useState<string>("");
  const [isPro, setIsPro] = useState(false);
  const [proSince, setProSince] = useState<string>("");
  const [proValidTill, setProValidTill] = useState<string>("");
  const [proExpiryDate, setProExpiryDate] = useState<string>("");
  const [userPlan, setUserPlan] = useState<string>("monthly");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("monthly");
  const [couponCode, setCouponCode] = useState("");
  const [couponResult, setCouponResult] = useState<any>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [referralCount, setReferralCount] = useState(0);
  const [referralConverted, setReferralConverted] = useState(0);
  const [referralBonus, setReferralBonus] = useState(false);
  const [referredBy, setReferredBy] = useState("");
  const [actionLoading, setActionLoading] = useState<string>("");
  const [helpTab, setHelpTab] = useState("ats");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadFileName, setUploadFileName] = useState("");
  const [uploadStatus, setUploadStatus] = useState<"idle"|"uploading"|"done">("idle");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [jdText, setJdText] = useState("");
  const [jdResult, setJdResult] = useState<any>(null);
  const [jdLoading, setJdLoading] = useState(false);
  async function sendEmail(type: string, extraData?: any) {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          type,
          email: user.email,
          name: user.displayName || user.email?.split("@")[0] || "User",
          ...extraData,
        }),
      });
    } catch (err) {
      console.error("Email send failed:", err);
    }
  }
  async function analyzeJD() {
    if (!requireLogin()) return;
    if (!resume.trim()) { showToast("Please upload your resume in ATS tab first!"); switchTab("ats"); return; }
    if (!jdText.trim()) { showToast("Please paste a job description!"); return; }
    const jdWords = jdText.trim().split(/\s+/).filter(Boolean).length;
    if (jdWords < 30) { showToast("⚠️ Please paste a complete job description (minimum 30 words)."); return; }
    setJdLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/jdanalyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ resume, jdText }),
      });
      const data = await res.json();
      if (data.error === "invalid_jd") {
        showToast("⚠️ " + (data.message || "Please paste a complete job description."));
        setJdLoading(false); return;
      }
      setJdResult(data);
      if (!data.error) {
        const snap = await getDocs(query(collection(db, "users"), where("uid", "==", user.uid)));
        if (!snap.empty) {
          const newCount = (snap.docs[0].data().jdAnalysesUsed || 0) + 1;
          await updateDoc(snap.docs[0].ref, { jdAnalysesUsed: newCount });
        }
      }
    } catch { showToast("Analysis failed. Try again."); }
    setJdLoading(false);
  }
  const downloadJDPdf = async () => {
    if (!jdResult) return;
    const { default: jsPDF } = await import("jspdf");
    const pdf = new jsPDF();
    const W = 210;
    let y = 46;

    function jdFooter() {
      pdf.setFillColor(5, 150, 105); pdf.rect(0, 282, W, 15, "F");
      pdf.setTextColor(167, 243, 208); pdf.setFontSize(7.5); pdf.setFont("helvetica", "normal");
      pdf.text("Generated by Upgrade Your Resume — AI Powered Career Suite", 15, 291);
      pdf.text("upgradeyourresume.com", 162, 291);
    }

    function jdCheckY(needed: number) {
      if (y + needed > 272) {
        jdFooter();
        pdf.addPage();
        pdf.setFillColor(248, 250, 252); pdf.rect(0, 0, W, 297, "F");
        pdf.setFillColor(5, 150, 105); pdf.rect(0, 0, W, 18, "F");
        pdf.setTextColor(255, 255, 255); pdf.setFontSize(10); pdf.setFont("helvetica", "bold");
        pdf.text("JD Match Analysis Report — continued", 15, 12);
        y = 26;
      }
    }

    function sectionBox(
      boxY: number, boxH: number,
      headerBg: [number,number,number], borderColor: [number,number,number],
      titleColor: [number,number,number], title: string
    ) {
      pdf.setFillColor(255, 255, 255); pdf.roundedRect(15, boxY, 180, boxH, 5, 5, "F");
      pdf.setDrawColor(...borderColor); pdf.setLineWidth(0.5); pdf.roundedRect(15, boxY, 180, boxH, 5, 5, "S");
      pdf.setFillColor(...headerBg); pdf.roundedRect(15, boxY, 180, 14, 5, 5, "F");
      pdf.setFillColor(...headerBg); pdf.rect(15, boxY + 9, 180, 5, "F");
      pdf.setTextColor(...titleColor); pdf.setFontSize(9.5); pdf.setFont("helvetica", "bold");
      pdf.text(title, 20, boxY + 10);
    }

    // Background + header
    pdf.setFillColor(230, 250, 245); pdf.rect(0, 0, W, 297, "F");
    pdf.setFillColor(5, 150, 105); pdf.rect(0, 0, W, 38, "F");
    pdf.setTextColor(255, 255, 255); pdf.setFontSize(20); pdf.setFont("helvetica", "bold");
    pdf.text("Upgrade Your Resume", 15, 16);
    pdf.setFontSize(9); pdf.setFont("helvetica", "normal");
    pdf.setTextColor(167, 243, 208); pdf.text("JD Match Analysis Report", 15, 26);
    pdf.setTextColor(253, 232, 200); pdf.text(new Date().toLocaleDateString("en-IN"), 162, 26);

    // Score colours
    const ms = jdResult.matchScore || 0;
    const sc: [number,number,number] = ms >= 70 ? [5,150,105] : ms >= 40 ? [249,115,22] : [220,38,38];
    const lbg: [number,number,number] = ms >= 70 ? [209,250,229] : ms >= 40 ? [253,232,200] : [254,226,226];
    const label = ms >= 70 ? "Strong Match" : ms >= 40 ? "Moderate Match" : "Needs Improvement";

    // Score card (left)
    pdf.setFillColor(255, 255, 255); pdf.roundedRect(15, 46, 55, 34, 5, 5, "F");
    pdf.setDrawColor(...lbg); pdf.setLineWidth(0.5); pdf.roundedRect(15, 46, 55, 34, 5, 5, "S");
    pdf.setTextColor(...sc); pdf.setFontSize(26); pdf.setFont("helvetica", "bold");
    pdf.text(`${ms}%`, 26, 66);
    pdf.setFontSize(8); pdf.setFont("helvetica", "normal"); pdf.setTextColor(107, 114, 128);
    pdf.text("JD Match Score", 18, 75);

    // Match label badge
    pdf.setFillColor(...lbg); pdf.roundedRect(78, 46, 52, 14, 4, 4, "F");
    pdf.setTextColor(...sc); pdf.setFontSize(9); pdf.setFont("helvetica", "bold");
    pdf.text(label, 81, 56);

    // Job info card (right bottom)
    pdf.setFillColor(255, 255, 255); pdf.roundedRect(78, 62, 117, 18, 4, 4, "F");
    pdf.setDrawColor(209, 250, 229); pdf.roundedRect(78, 62, 117, 18, 4, 4, "S");
    const titleLine = `${jdResult.jobTitle || "Position"}${jdResult.company ? "  |  " + jdResult.company : ""}`;
    pdf.setTextColor(17, 24, 39); pdf.setFontSize(9.5); pdf.setFont("helvetica", "bold");
    pdf.text(pdf.splitTextToSize(titleLine, 108)[0], 83, 70);
    y = 88;

    // Overall verdict
    if (jdResult.overallVerdict) {
      const vLines = pdf.splitTextToSize(jdResult.overallVerdict, 155);
      const vH = 14 + vLines.length * 9;
      jdCheckY(vH + 8);
      pdf.setFillColor(255, 255, 255); pdf.roundedRect(15, y, 180, vH, 4, 4, "F");
      pdf.setDrawColor(209, 250, 229); pdf.setLineWidth(0.3); pdf.roundedRect(15, y, 180, vH, 4, 4, "S");
      pdf.setFillColor(240, 253, 244); pdf.roundedRect(15, y, 42, vH, 4, 4, "F");
      pdf.setFillColor(240, 253, 244); pdf.rect(49, y, 8, vH, "F");
      pdf.setTextColor(5, 150, 105); pdf.setFontSize(8); pdf.setFont("helvetica", "bold");
      pdf.text("VERDICT", 20, y + 9);
      pdf.setTextColor(55, 65, 81); pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5);
      pdf.text(vLines, 62, y + 9);
      y += vH + 8;
    }

    // Missing keywords
    const missing = jdResult.missingKeywords || [];
    const missingText = missing.join("   |   ") || "None";
    const missingLines = pdf.splitTextToSize(missingText, 168);
    const missingH = 20 + missingLines.length * 9;
    jdCheckY(missingH + 8);
    sectionBox(y, missingH, [254,226,226], [252,165,165], [220,38,38], `Missing Keywords  (${missing.length})`);
    pdf.setTextColor(55, 65, 81); pdf.setFontSize(8.5); pdf.setFont("helvetica", "normal");
    pdf.text(missingLines, 20, y + 18);
    y += missingH + 8;

    // Present keywords
    const present = jdResult.presentKeywords || [];
    const presentText = present.join("   |   ") || "None";
    const presentLines = pdf.splitTextToSize(presentText, 168);
    const presentH = 20 + presentLines.length * 9;
    jdCheckY(presentH + 8);
    sectionBox(y, presentH, [220,252,231], [134,239,172], [22,163,74], `Present Keywords  (${present.length})`);
    pdf.setTextColor(55, 65, 81); pdf.setFontSize(8.5); pdf.setFont("helvetica", "normal");
    pdf.text(presentLines, 20, y + 18);
    y += presentH + 8;

    // AI Suggestions
    const suggestions = jdResult.suggestions || [];
    if (suggestions.length > 0) {
      const allSuggLines = suggestions.map((s: string, i: number) => pdf.splitTextToSize(`${i + 1}.  ${s}`, 166));
      const suggH = 20 + allSuggLines.reduce((a: number, l: string[]) => a + l.length * 9, 0);
      jdCheckY(suggH + 8);
      sectionBox(y, suggH, [219,234,254], [147,197,253], [29,78,216], "AI Suggestions");
      let sy = y + 18;
      allSuggLines.forEach((lines: string[]) => {
        pdf.setTextColor(30, 64, 175); pdf.setFontSize(8.5); pdf.setFont("helvetica", "normal");
        pdf.text(lines, 20, sy); sy += lines.length * 9;
      });
      y += suggH + 8;
    }

    if (!jdResult.isProLocked) {
      // Resume Tweaks
      const tweaks = jdResult.resumeTweaks || [];
      if (tweaks.length > 0) {
        const allTweakLines = tweaks.map((t: string) => pdf.splitTextToSize(`•  ${t}`, 166));
        const tweakH = 20 + allTweakLines.reduce((a: number, l: string[]) => a + l.length * 9, 0);
        jdCheckY(tweakH + 8);
        sectionBox(y, tweakH, [254,243,199], [253,186,116], [194,65,12], "Resume Tweaks");
        let ty = y + 18;
        allTweakLines.forEach((lines: string[]) => {
          pdf.setTextColor(154, 52, 18); pdf.setFontSize(8.5); pdf.setFont("helvetica", "normal");
          pdf.text(lines, 20, ty); ty += lines.length * 9;
        });
        y += tweakH + 8;
      }

      // Section Feedback
      const feedbackEntries = Object.entries(jdResult.sectionFeedback || {});
      if (feedbackEntries.length > 0) {
        const allFLines = feedbackEntries.map(([sec, fb]: any) => ({ sec, lines: pdf.splitTextToSize(fb, 148) }));
        const feedH = 20 + allFLines.reduce((a: number, f: any) => a + f.lines.length * 9 + 2, 0);
        jdCheckY(feedH + 8);
        sectionBox(y, feedH, [237,233,254], [196,181,253], [124,58,237], "Section Feedback");
        let fy = y + 18;
        allFLines.forEach(({ sec, lines }: any) => {
          pdf.setTextColor(124, 58, 237); pdf.setFontSize(8.5); pdf.setFont("helvetica", "bold");
          pdf.text(`${sec.charAt(0).toUpperCase() + sec.slice(1)}:`, 20, fy);
          pdf.setTextColor(76, 29, 149); pdf.setFont("helvetica", "normal");
          pdf.text(lines, 52, fy); fy += lines.length * 9 + 2;
        });
        y += feedH + 8;
      }

      // Skill Gaps
      const gaps = jdResult.skillGaps || [];
      if (gaps.length > 0) {
        const allGapLines = gaps.map((g: string) => pdf.splitTextToSize(`•  ${g}`, 166));
        const gapH = 20 + allGapLines.reduce((a: number, l: string[]) => a + l.length * 9, 0);
        jdCheckY(gapH + 8);
        sectionBox(y, gapH, [243,244,246], [209,213,219], [55,65,81], "Skill Gaps to Address");
        let gy = y + 18;
        allGapLines.forEach((lines: string[]) => {
          pdf.setTextColor(107, 114, 128); pdf.setFontSize(8.5); pdf.setFont("helvetica", "normal");
          pdf.text(lines, 20, gy); gy += lines.length * 9;
        });
        y += gapH + 8;
      }
    }

    jdFooter();
    pdf.save("JD-Match-Report-UpgradeYourResume.pdf");
  };
  const [resume, setResume] = useState("");
  const [job, setJob] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [resumeLine, setResumeLine] = useState("");
  const [resumeOutput, setResumeOutput] = useState("");
  const [coverRole, setCoverRole] = useState("");
  const [coverCompany, setCoverCompany] = useState("");
  const [coverOutput, setCoverOutput] = useState("");
  const [linkedinRole, setLinkedinRole] = useState("");
  const [linkedinOutput, setLinkedinOutput] = useState("");
  const [linkedinExportOutput, setLinkedinExportOutput] = useState("");
  const [linkedinExportLoading, setLinkedinExportLoading] = useState(false);
  const [savedResumes, setSavedResumes] = useState<any[]>([]);
  const [saveResumeName, setSaveResumeName] = useState("");
  const [savingResume, setSavingResume] = useState(false);
  const [interviewJD, setInterviewJD] = useState("");
  const [interviewResult, setInterviewResult] = useState<any>(null);
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [isFirstSession, setIsFirstSession] = useState(false);
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [idleCountdown, setIdleCountdown] = useState(120);
  const [resumeBlur, setResumeBlur] = useState(false);
  const [coverBlur, setCoverBlur] = useState(false);
  const [linkedinBlur, setLinkedinBlur] = useState(false);
  const [linkedinExportBlur, setLinkedinExportBlur] = useState(false);
  const [showScanLimitModal, setShowScanLimitModal] = useState(false);
  const [shareLoading, setShareLoading] = useState<"whatsapp" | "twitter" | null>(null);

  // ── Template states ──────────────────────────────────────────

  const fileRef = useRef<HTMLInputElement>(null);
  // ── Inactivity logout (timestamp-based so it survives tab backgrounding) ──
  const lastActivityRef = useRef<number>(Date.now());   // wall-clock of last user action
  const idleCheckRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const IDLE_WARN_MS  = 13 * 60 * 1000;   // show warning after 13 min idle
  const IDLE_TOTAL_MS = 15 * 60 * 1000;   // auto-logout after 15 min idle
  const emptyResult = { score: 0, matched: [] as string[], missing: [] as string[], suggestions: [] as string[] };
  const [result, setResult] = useState(emptyResult);

  function normalize(data: any) {
    return {
      score: Number(data?.score ?? 0),
      matched: Array.isArray(data?.matched) ? data.matched : [],
      missing: Array.isArray(data?.missing) ? data.missing : [],
      suggestions: Array.isArray(data?.suggestions) ? data.suggestions : [],
    };
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  // Stamp activity — called on every user interaction
  function stampActivity() {
    lastActivityRef.current = Date.now();
    // If the warning is showing and user does something (e.g. moves mouse), dismiss it
    setShowIdleWarning(false);
  }

  async function handleAutoLogout() {
    if (idleCheckRef.current) clearInterval(idleCheckRef.current);
    setShowIdleWarning(false);
    await signOut(auth);
    showToast("You have been logged out due to inactivity.");
  }

  async function shareScoreCard(platform: "whatsapp" | "twitter") {
    const isStrongScore = score >= 70;
    const isModScore    = score >= 40 && score < 70;

    // ── Twitter / X ────────────────────────────────────────────────────────
    if (platform === "twitter") {
      setShareLoading("twitter");
      try {
        const blob = await generateScoreCard(score, result.matched, result.missing);
        const file = new File([blob], "ats-score-upgradeyourresume.png", { type: "image/png" });

        const statusLine = isStrongScore
          ? `my resume is crushing the ATS filter 🚀`
          : isModScore
          ? `ATS says: room to grow ⚡ — optimizing now`
          : `reality check — most resumes never reach a human ⚠️`;

        const matchLine = isStrongScore
          ? `✅ ${result.matched.length} keywords matched — fully ATS-optimised`
          : `✅ ${result.matched.length} matched · 📌 ${result.missing.length} keywords left to add`;

        const tweetText =
          `🎯 ATS Score: ${score}% — ${statusLine}\n\n` +
          `${matchLine}\n\n` +
          `Analysed with @upgradeyourresume — 100% free for your first scan.\n` +
          `Is YOUR resume ATS-ready? 👇\n` +
          `upgradeyourresume.com\n\n` +
          `#Resume #ATS #JobSearch #Hiring #CareerTips #GetHired`;

        if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
          // Mobile: native share sheet → user picks Twitter/X; image attaches automatically
          await navigator.share({ files: [file], text: tweetText });
        } else {
          // Desktop: download the card → open Twitter intent with pre-filled text
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = "ats-score-upgradeyourresume.png"; a.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`, "_blank");
          showToast("📥 Card downloaded! Attach it to your tweet for max impact 🔥");
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") showToast("Could not share. Try again.");
      }
      setShareLoading(null);
      return;
    }

    // ── WhatsApp — generate branded image card and share via Web Share API ──
    setShareLoading("whatsapp");
    try {
      const blob = await generateScoreCard(score, result.matched, result.missing);
      const file = new File([blob], "ats-score-upgradeyourresume.png", { type: "image/png" });
      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
        // Native share sheet (mobile) — user picks WhatsApp, Instagram, etc.
        await navigator.share({
          files: [file],
          text: `🎯 My resume just scored ${score}% on ATS! Check yours free at upgradeyourresume.com`,
        });
      } else {
        // Desktop fallback — download the card image + open wa.me text link
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "ats-score-upgradeyourresume.png"; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        const msg = `🎯 My resume just scored ${score}% on ATS!\n\n✅ Keywords matched: ${result.matched.length}\n📌 Keywords to improve: ${result.missing.length}\n\n🔍 Check if YOUR resume is passing ATS filters — free!\n👉 upgradeyourresume.com\n\n— via Upgrade Your Resume`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
        showToast("📥 Score card downloaded! Share it on WhatsApp.");
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") showToast("Could not share. Try again.");
    }
    setShareLoading(null);
  }

  useEffect(() => {
    const saved = sessionStorage.getItem("ncl_tab") as TabType;
    const valid: TabType[] = ["ats","resume","cover","linkedin","jdanalyzer","billing","help","dashboard","interview"];
    if (saved && valid.includes(saved)) setTab(saved);
    // Capture referral code from URL and persist it
    const params = new URLSearchParams(window.location.search);
    // Deep link to a tab, e.g. /?tab=billing (used by the chat assistant and site links)
    const urlTab = params.get("tab") as TabType | null;
    if (urlTab && valid.includes(urlTab)) switchTab(urlTab);
    const ref = params.get("ref");
    if (ref) {
      localStorage.setItem("ref_code", ref.toUpperCase());
      // Clean URL without reload
      const clean = window.location.pathname;
      window.history.replaceState({}, "", clean);
    }
    getRedirectResult(auth)
      .then((result) => { if (result?.user) setUser(result.user); })
      .catch((err) => { if (err?.code !== "auth/no-current-user") showToast("Sign-in failed. Open the site in Chrome or Safari and try again."); });
    const unsub = onAuthStateChanged(auth, (u) => { setUser(u); setBooting(false); });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (user) { loadHistory(); loadUserPlan(); loadSavedResumes(); }
    else { setHistory([]); setScansUsed(0); setIsPro(false); setSavedResumes([]); setIsFirstSession(false); }
  }, [user]);

  // ── Smooth countdown display: 1-second tick only while warning is visible ──
  // The main idle checker (5s) handles actual logout logic; this only drives the
  // countdown display so it ticks every second instead of every 5 seconds.
  useEffect(() => {
    if (!showIdleWarning) return;
    const displayTick = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = IDLE_TOTAL_MS - elapsed;
      if (remaining <= 0) {
        clearInterval(displayTick);
        return;
      }
      setIdleCountdown(Math.ceil(remaining / 1000));
    }, 1_000);
    return () => clearInterval(displayTick);
  }, [showIdleWarning]);

  useEffect(() => {
    if (!user) {
      // Clear checker when user logs out
      if (idleCheckRef.current) clearInterval(idleCheckRef.current);
      return;
    }

    // Stamp last activity whenever user does anything
    lastActivityRef.current = Date.now();
    const events = ["mousemove", "mousedown", "keypress", "keydown", "touchstart", "scroll", "click", "pointerdown"];
    events.forEach((e) => window.addEventListener(e, stampActivity, { passive: true }));

    // ── Core idle checker ──────────────────────────────────────────────────
    // Runs every 5 s. Uses Date.now() arithmetic so it stays correct even if
    // the browser throttles/pauses the interval while the tab is hidden.
    const checkIdle = () => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = IDLE_TOTAL_MS - elapsed;  // ms until forced logout

      if (remaining <= 0) {
        // Past deadline — logout immediately
        handleAutoLogout();
        return;
      }

      if (elapsed >= IDLE_WARN_MS) {
        // Inside the warning window — show warning with accurate countdown
        const secondsLeft = Math.ceil(remaining / 1000);
        setIdleCountdown(secondsLeft);
        setShowIdleWarning(true);
      } else {
        // Still inside safe zone — make sure warning is hidden
        setShowIdleWarning(false);
      }
    };

    idleCheckRef.current = setInterval(checkIdle, 5_000);  // 5-second polling

    // ── visibilitychange: fires the check IMMEDIATELY when user returns ───
    // This is the key fix — even if the interval was throttled for 10 minutes,
    // as soon as the tab becomes visible we check the real elapsed time.
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkIdle();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      events.forEach((e) => window.removeEventListener(e, stampActivity));
      document.removeEventListener("visibilitychange", onVisibility);
      if (idleCheckRef.current) clearInterval(idleCheckRef.current);
      setShowIdleWarning(false);
    };
  }, [user]);

  async function loadHistory() {
    if (!user) return;
    const snap = await getDocs(query(collection(db, "reports"), where("uid", "==", user.uid)));
    const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    docs.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    setHistory(docs);
  }

  async function loadUserPlan() {
    if (!user) return;
    const snap = await getDocs(query(collection(db, "users"), where("uid", "==", user.uid)));
    if (snap.empty) {
      const newCode = generateReferralCode(user.uid);
      const refBy = localStorage.getItem("ref_code") || "";
      localStorage.removeItem("ref_code");
      setIsFirstSession(true);
      await addDoc(collection(db, "users"), {
        uid: user.uid, email: user.email, plan: "free",
        scansUsed: 0, scansLimit: 3,
        monthYear: new Date().toISOString().slice(0, 7),
        createdAt: serverTimestamp(),
        firstSessionActive: true,
        referralCode: newCode,
        referralCount: 0,
        referralConverted: 0,
        referredBy: refBy,
        referralBonus: !!refBy,
      });
      setReferralCode(newCode);
      if (refBy) {
        setReferralBonus(true);
        setReferredBy(refBy);
        // Increment referrer's referralCount
        const refSnap = await getDocs(query(collection(db, "users"), where("referralCode", "==", refBy)));
        if (!refSnap.empty) await updateDoc(refSnap.docs[0].ref, { referralCount: (refSnap.docs[0].data().referralCount || 0) + 1 });
      }
      // Send welcome email for new signups
      sendEmail("welcome");
      setScansUsed(0); setIsPro(false);
      
    } else {
      const data = snap.docs[0].data();
      const currentMonth = new Date().toISOString().slice(0, 7);
      if (data.monthYear !== currentMonth) {
        await updateDoc(snap.docs[0].ref, { scansUsed: 0, monthYear: currentMonth });
        setScansUsed(0);
      } else {
        setScansUsed(data.scansUsed || 0);
      }
      if (data.plan === "pro" && data.proExpiry) {
        if (new Date(data.proExpiry) < new Date()) {
          await updateDoc(snap.docs[0].ref, { plan: "free" });
          setIsPro(false);
        } else {
          setIsPro(true);
        }
      } else {
        setIsPro(data.plan === "pro");
      }
      if (data.firstSessionActive === true) {
        setIsFirstSession(true);
        await updateDoc(snap.docs[0].ref, { firstSessionActive: false });
      }
      setUserPlan(data.proPlan || "monthly");
      setJdAnalysesUsed(data.jdAnalysesUsed || 0);
      if (data.proSince) setProSince(new Date(data.proSince).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }));
      if (data.proExpiry) {
        setProValidTill(new Date(data.proExpiry).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }));
        setProExpiryDate(data.proExpiry);
      }
      if (data.createdAt?.toDate) setMemberSince(data.createdAt.toDate().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }));
      // Referral fields — generate code if missing (legacy users)
      if (data.referralCode) {
        setReferralCode(data.referralCode);
      } else {
        const newCode = generateReferralCode(user.uid);
        await updateDoc(snap.docs[0].ref, { referralCode: newCode, referralCount: 0, referralConverted: 0 });
        setReferralCode(newCode);
      }
      setReferralCount(data.referralCount || 0);
      setReferralConverted(data.referralConverted || 0);
      setReferralBonus(!!data.referralBonus);
      setReferredBy(data.referredBy || "");
    }
  }

  function generateReferralCode(uid: string): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const rand = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    return uid.slice(0, 4).toUpperCase() + rand;
  }

  function requireLogin() {
    if (!user) { alert("Please login first."); return false; }
    return true;
  }

  async function login() {
    const ua = navigator.userAgent;
    const isInApp = /FBAN|FBAV|Instagram|WhatsApp|Line|Twitter|TikTok|MicroMessenger/i.test(ua);
    if (isInApp) {
      alert("Please open this page in Chrome or Safari to sign in with Google.");
      return;
    }
    // Try popup first on all browsers — Chrome mobile opens popup as a new tab which works reliably.
    // Popup must be called before any await to preserve the user-gesture context.
    try {
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      if (e?.code === "auth/popup-blocked") {
        // Popup was blocked by browser — fall back to redirect
        try {
          await signInWithRedirect(auth, provider);
        } catch { showToast("Login failed. Please try again."); }
      } else if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") {
        // User closed the popup — do nothing silently
      } else {
        showToast("Login failed. Please try again.");
      }
    }
  }

  async function logout() {
    showToast("✅ Logged out successfully!");
    await signOut(auth);
  }

  async function analyze() {
    if (!requireLogin()) return;
    if (!resume.trim() || !job.trim()) return;
    if (!isPro && scansUsed >= scanLimit) { setShowScanLimitModal(true); return; }
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ resume, job }) });
      if (res.status === 403) { setShowScanLimitModal(true); setLoading(false); return; }
      const data = await res.json();
      const finalData = normalize(data);
      setResult(finalData);
      await addDoc(collection(db, "reports"), { uid: user.uid, ...finalData, createdAt: serverTimestamp() });
      // scansUsed is incremented server-side in /api/analyze — use the returned count
      if (data.scansUsed !== undefined) setScansUsed(data.scansUsed);
      await loadHistory();
    } catch { alert("Analyze failed."); }
    setLoading(false);
  }

  async function uploadFile(file?: File) {
    if (!file) return;

    // Per-format file size limits
    const ext = file.name.split(".").pop()?.toLowerCase();
    const sizeLimits: Record<string, number> = { pdf: 5, docx: 5, txt: 1, jpg: 5, jpeg: 5, png: 5 };
    const limitMB = sizeLimits[ext || ""] ?? 5;
    if (file.size > limitMB * 1024 * 1024) {
      showToast(`File too large. Maximum size for ${ext?.toUpperCase()} is ${limitMB}MB. Please compress or trim your resume.`);
      return;
    }

    setUploadFileName(file.name);
    setUploadStatus("uploading");
    setUploadProgress(0);
    const interval = setInterval(() => {
      setUploadProgress(p => { if (p >= 90) { clearInterval(interval); return 90; } return p + 15; });
    }, 200);
    try {
      let text = "";
      if (ext === "pdf") {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@5.6.205/build/pdf.worker.min.mjs";
        const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          text += content.items.map((x: any) => x.str || "").join(" ") + "\n";
        }
      } else if (ext === "docx") {
        const mammoth = await import("mammoth");
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        text = result.value;
      } else if (ext === "txt") {
        text = await file.text();
      } else if (["jpg", "jpeg", "png"].includes(ext || "")) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve((reader.result as string).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const token = await user?.getIdToken();
        const ocrRes = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ base64, mimeType: file.type || "image/jpeg" }),
        });
        const ocrData = await ocrRes.json();
        if (!ocrRes.ok) throw new Error(ocrData.error || "Image OCR failed");
        text = ocrData.text || "";
        if (!text.trim()) throw new Error("Could not read text from image. Try a clearer photo.");
      } else {
        showToast("Unsupported file. Use PDF, DOCX, TXT, or JPG.");
        clearInterval(interval); setUploadStatus("idle"); return;
      }

      // Cap extracted text to ~15,000 characters to stay within AI token limits
      const MAX_CHARS = 15000;
      if (text.length > MAX_CHARS) {
        text = text.slice(0, MAX_CHARS);
        showToast("⚠️ Resume is very long — only the first portion was kept. Consider a 2-page resume.");
      }
      setResume(text);
      sessionStorage.setItem("ncl_resume_text", text);
      clearInterval(interval);
      setUploadProgress(100);
      setTimeout(() => {
        setUploadProgress(0);
        setUploadSuccess(true);
        setTimeout(() => setUploadSuccess(false), 3000);
      }, 600);
      setUploadStatus("done");
      showToast(`${file.name} uploaded!`);
    } catch {
      clearInterval(interval);
      setUploadStatus("idle");
      showToast("Upload failed. Try again.");
    }
  }

  function clearAll() { setResume(""); setJob(""); setResult(emptyResult); setUploadStatus("idle"); setUploadProgress(0); setUploadFileName(""); }
  function loadReport(item: any) { setResult(normalize(item)); }

  async function removeReport(id: string) {
    setActionLoading(`delete-${id}`);
    try { await deleteDoc(doc(db, "reports", id)); await loadHistory(); showToast("Report deleted!"); }
    catch { showToast("Delete failed."); }
    setActionLoading("");
  }

  async function exportPdf(data?: any) {
    const d = normalize(data || result);
    if (!d.score) { alert("Please analyze first."); return; }
    const { default: jsPDF } = await import("jspdf");
    const pdf = new jsPDF();
    const W = 210;
    pdf.setFillColor(230, 250, 245); pdf.rect(0, 0, W, 100, "F");
    pdf.setFillColor(254, 249, 240); pdf.rect(0, 100, W, 97, "F");
    pdf.setFillColor(253, 232, 232); pdf.rect(0, 197, W, 100, "F");
    pdf.setFillColor(5, 150, 105); pdf.rect(0, 0, W, 38, "F");
    pdf.setTextColor(255,255,255); pdf.setFontSize(20); pdf.setFont("helvetica","bold");
    pdf.text("Upgrade Your Resume", 15, 16);
    pdf.setFontSize(9); pdf.setFont("helvetica","normal");
    pdf.setTextColor(167,243,208); pdf.text("ATS Resume Analysis Report", 15, 26);
    pdf.setTextColor(253,232,200); pdf.text(new Date().toLocaleDateString("en-IN"), 162, 26);
    const sc = d.score >= 70 ? [5,150,105] : d.score >= 40 ? [249,115,22] : [220,38,38];
    pdf.setFillColor(255,255,255); pdf.roundedRect(15,46,85,34,5,5,"F");
    pdf.setDrawColor(209,250,229); pdf.setLineWidth(0.5); pdf.roundedRect(15,46,85,34,5,5,"S");
    pdf.setTextColor(sc[0],sc[1],sc[2]); pdf.setFontSize(28); pdf.setFont("helvetica","bold");
    pdf.text(`${d.score}%`, 32, 67);
    pdf.setFontSize(9); pdf.setFont("helvetica","normal"); pdf.setTextColor(107,114,128); pdf.text("ATS Score", 22, 75);
    const label = d.score >= 70 ? "Strong Match" : d.score >= 40 ? "Moderate Match" : "Needs Improvement";
    const lbg = d.score >= 70 ? [209,250,229] : d.score >= 40 ? [253,232,200] : [254,226,226];
    pdf.setFillColor(lbg[0],lbg[1],lbg[2]); pdf.roundedRect(108,46,82,34,5,5,"F");
    pdf.setTextColor(sc[0],sc[1],sc[2]); pdf.setFontSize(13); pdf.setFont("helvetica","bold"); pdf.text(label, 118, 67);
    pdf.setFillColor(255,255,255); pdf.roundedRect(15,88,180,36,5,5,"F");
    pdf.setDrawColor(209,250,229); pdf.roundedRect(15,88,180,36,5,5,"S");
    pdf.setTextColor(5,150,105); pdf.setFontSize(10); pdf.setFont("helvetica","bold"); pdf.text("Matched Keywords", 22, 100);
    pdf.setTextColor(55,65,81); pdf.setFontSize(8.5); pdf.setFont("helvetica","normal");
    pdf.text(pdf.splitTextToSize(d.matched.length ? d.matched.join("  •  ") : "None", 168).slice(0,2), 22, 110);
    pdf.setFillColor(255,255,255); pdf.roundedRect(15,132,180,36,5,5,"F");
    pdf.setDrawColor(254,226,226); pdf.roundedRect(15,132,180,36,5,5,"S");
    pdf.setTextColor(220,38,38); pdf.setFontSize(10); pdf.setFont("helvetica","bold"); pdf.text("Missing Keywords", 22, 144);
    pdf.setTextColor(55,65,81); pdf.setFontSize(8.5); pdf.setFont("helvetica","normal");
    pdf.text(pdf.splitTextToSize(d.missing.length ? d.missing.join("  •  ") : "None", 168).slice(0,2), 22, 154);
    pdf.setFillColor(255,255,255); pdf.roundedRect(15,176,180,68,5,5,"F");
    pdf.setDrawColor(253,232,200); pdf.roundedRect(15,176,180,68,5,5,"S");
    pdf.setTextColor(249,115,22); pdf.setFontSize(10); pdf.setFont("helvetica","bold"); pdf.text("Improvement Suggestions", 22, 188);
    pdf.setTextColor(55,65,81); pdf.setFontSize(8.5); pdf.setFont("helvetica","normal");
    d.suggestions.forEach((s: string, i: number) => { pdf.text(pdf.splitTextToSize(`${i+1}.  ${s}`, 166)[0], 22, 198 + i * 11); });
    pdf.setFillColor(5,150,105); pdf.rect(0,282,W,15,"F");
    pdf.setTextColor(167,243,208); pdf.setFontSize(7.5);
    pdf.text("Generated by Upgrade Your Resume — AI Powered Career Suite", 15, 291);
    pdf.text("upgradeyourresume.com", 162, 291);
    pdf.save("ATS_Report_UpgradeYourResume.pdf");
  }

  async function applyCoupon(plan: string) {
    if (!couponCode.trim()) { showToast("Enter a coupon code"); return; }
    setCouponLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: couponCode.trim(), plan }),
      });
      const data = await res.json();
      if (data.valid) {
        setCouponResult({ ...data, plan });
        showToast(`✅ Coupon applied! ${data.type === "percent" ? data.value + "% off" : "₹" + data.value + " off"}`);
      } else {
        setCouponResult(null);
        showToast("❌ " + (data.error || "Invalid coupon"));
      }
    } catch { showToast("Failed to apply coupon"); }
    setCouponLoading(false);
  }

  async function handlePayment(planType: string, amount: number) {
    if (!requireLogin()) return;
    setPaymentLoading(true);
    setSelectedPlan(planType);
    const activeCoupon = couponResult?.plan === planType ? couponResult : null;
    // Referral bonus: 10% off first purchase if user was referred and not yet pro
    const refDiscount = !isPro && referralBonus && !activeCoupon ? Math.floor(amount * 0.1) : 0;
    const finalAmount = activeCoupon ? activeCoupon.finalAmount : Math.max(100, amount - refDiscount);
    try {
      const res = await fetch("/api/razorpay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create_order", plan: planType, uid: user.uid, amount: finalAmount }) });
      const { order } = await res.json();
      const planLabels: any = { monthly: "Pro Monthly", quarterly: "Pro Quarterly", annual: "Pro Annual" };
      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: order.amount, currency: order.currency,
        name: "Upgrade Your Resume", description: planLabels[planType] + (activeCoupon ? ` (Coupon: ${couponCode})` : ""),
        order_id: order.id,
        handler: async function (response: any) {
          // Pass uid + planType so the server can upgrade Firestore — never do it client-side
          const verifyRes = await fetch("/api/razorpay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "verify_payment", ...response, uid: user.uid, planType }) });
          const v = await verifyRes.json();
          if (v.success) {
            // Plan already upgraded in Firestore by the server — just update UI state
            setIsPro(true); setUserPlan(planType);
            if (activeCoupon?.couponId) {
              await fetch("/api/coupon/use", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ couponId: activeCoupon.couponId }) });
            }
            if (referredBy) {
              const tok = await user.getIdToken();
              await fetch("/api/referral", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` }, body: JSON.stringify({ referralCode: referredBy }) });
              setReferralBonus(false);
            }
            setCouponCode(""); setCouponResult(null);
            sendEmail("payment", { plan: planType, orderId: response.razorpay_order_id || "" });
            sendEmail("pro_activation", { plan: planType });
            setProSince(new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }));
            showToast(`Payment successful! ${planLabels[planType]} activated!`);
          } else { showToast("Verification failed. Contact support."); }
        },
        prefill: { name: user?.displayName || "", email: user?.email || "" },
        theme: { color: planType === "annual" ? "#f97316" : planType === "quarterly" ? "#06b6d4" : "#059669" },
      };
      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch { showToast("Payment failed. Try again."); }
    setPaymentLoading(false);
  }

  async function improveResume() {
    if (!requireLogin()) return;
    if (!resumeLine.trim()) return;
    setResumeOutput("Generating..."); setResumeBlur(false);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ prompt: `Rewrite this resume bullet point professionally with measurable impact:\n${resumeLine}` }) });
      const data = await res.json();
      setResumeOutput(data.output);
      if (data.requiresUpgrade) setTimeout(() => setResumeBlur(true), 200);
    } catch { setResumeOutput("Failed."); }
  }

  async function generateCover() {
    if (!requireLogin()) return;
    if (!coverRole.trim() || !coverCompany.trim()) return;
    setCoverOutput("Generating..."); setCoverBlur(false);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ prompt: `Write a professional cover letter for ${coverRole} role at ${coverCompany}. Keep it concise and impressive.` }) });
      const data = await res.json();
      setCoverOutput(data.output);
      if (data.requiresUpgrade) setTimeout(() => setCoverBlur(true), 200);
    } catch { setCoverOutput("Failed."); }
  }

  async function generateLinkedin() {
    if (!requireLogin()) return;
    if (!linkedinRole.trim()) return;
    setLinkedinOutput("Generating..."); setLinkedinBlur(false);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ prompt: `Create a strong LinkedIn headline and About section for a ${linkedinRole}. Optimize for recruiter SEO.` }) });
      const data = await res.json();
      setLinkedinOutput(data.output);
      if (data.requiresUpgrade) setTimeout(() => setLinkedinBlur(true), 200);
    } catch { setLinkedinOutput("Failed."); }
  }

  async function generateLinkedInExport() {
    if (!resume.trim()) { showToast("Upload your resume in the ATS tab first!"); return; }
    const role = linkedinRole.trim() || "Professional";
    setLinkedinExportLoading(true);
    setLinkedinExportOutput(""); setLinkedinExportBlur(false);
    try {
      const token = await user.getIdToken();
      const prompt = `Based on this resume, generate a complete LinkedIn profile export for the role of "${role}". Structure your response EXACTLY with these section headers:

HEADLINE:
[One powerful line, max 220 chars: Role | Top Skill | Key Metric | Industry]

ABOUT:
[3-4 paragraph professional summary. First person. Keyword-rich. End with: Open to opportunities in ${role}.]

EXPERIENCE BULLETS:
[For EACH job in the resume, list: Job Title at Company → then 3 achievement bullet points with numbers]

SKILLS:
[Comma-separated list of 35-40 skills from this resume relevant to the role]

Resume:
${resume.slice(0, 4000)}`;
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ prompt }) });
      const data = await res.json();
      setLinkedinExportOutput(data.output || "Generation failed.");
      if (data.requiresUpgrade) setTimeout(() => setLinkedinExportBlur(true), 200);
    } catch { setLinkedinExportOutput("Failed. Try again."); }
    setLinkedinExportLoading(false);
  }

  async function loadSavedResumes() {
    if (!user) return;
    const snap = await getDocs(query(collection(db, "resumes_saved"), where("uid", "==", user.uid)));
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    setSavedResumes(docs);
  }

  async function saveCurrentResume() {
    if (!resume.trim()) { showToast("No resume text to save. Upload a resume first."); return; }
    if (!isPro && savedResumes.length >= 3) { showToast("Free plan: max 3 saved profiles. Upgrade to Pro for unlimited."); switchTab("billing"); return; }
    const name = saveResumeName.trim() || `Resume ${new Date().toLocaleDateString("en-IN")}`;
    setSavingResume(true);
    await addDoc(collection(db, "resumes_saved"), { uid: user.uid, name, content: resume, createdAt: serverTimestamp() });
    setSaveResumeName("");
    await loadSavedResumes();
    showToast(`"${name}" saved!`);
    setSavingResume(false);
  }

  async function deleteSavedResume(id: string) {
    await deleteDoc(doc(db, "resumes_saved", id));
    setSavedResumes(prev => prev.filter((r: any) => r.id !== id));
    showToast("Profile deleted.");
  }

  async function generateInterviewQuestions() {
    const jd = interviewJD.trim() || jdText.trim();
    if (!jd) { showToast("Paste a job description to generate questions."); return; }
    setInterviewLoading(true);
    setInterviewResult(null);
    try {
      const token = await user.getIdToken();
      const resumeCtx = resume.trim() ? `\n\nCandidate resume:\n${resume.slice(0, 2000)}` : "";
      const prompt = `Generate an interview prep guide for this job description.${resumeCtx}\n\nJob Description:\n${jd.slice(0, 2000)}\n\nRespond in valid JSON only:\n{"role":"job title","company":"company or empty","technical":[{"question":"...","tip":"..."}],"behavioral":[{"question":"...","tip":"STAR format hint"}],"companyQ":[{"question":"...","tip":"..."}]}\n\nGenerate: 5 technical, 5 behavioral, 3 company questions. Make them specific to this role.`;
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ prompt }) });
      const data = await res.json();
      try {
        const cleaned = (data.output || "").replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        setInterviewResult(JSON.parse(cleaned));
      } catch { setInterviewResult({ raw: data.output }); }
    } catch { showToast("Generation failed. Try again."); }
    setInterviewLoading(false);
  }

  const score = Number(result.score || 0);
  const angle = score * 3.6;
  const ring = score < 40 ? "#dc2626" : score < 70 ? "#f97316" : "#059669";

  function handleLockedTab(t: TabType) {
    if (t === "templates") {
      sessionStorage.setItem("ncl_resume_text", resume);
      window.location.href = "/templates";
      return;
    }
    // All tabs are accessible — blur overlay handles upgrade prompting
    switchTab(t);
    setSidebarOpen(false);
  }

  // ── SEO shell: renders in ALL states so Google crawlers always see it ────────
  const HomepageSeoShell = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            { "@type": "Question", name: "Is the ATS resume checker free?", acceptedAnswer: { "@type": "Answer", text: "Yes. Upload your resume and paste a job description to get your ATS match score instantly — no signup required for your first scan." } },
            { "@type": "Question", name: "How does the AI resume writer work?", acceptedAnswer: { "@type": "Answer", text: "Our AI analyzes your existing resume and the target job description, then rewrites it to include missing keywords and improve ATS compatibility." } },
            { "@type": "Question", name: "Can AI write my cover letter?", acceptedAnswer: { "@type": "Answer", text: "Yes. Paste the job description and your resume, and get a personalized, recruiter-ready cover letter in seconds." } },
            { "@type": "Question", name: "How does the LinkedIn Profile Optimizer help?", acceptedAnswer: { "@type": "Answer", text: "Our LinkedIn Optimizer rewrites your headline and About section with the right keywords for your target role, helping you rank higher in recruiter searches." } },
            { "@type": "Question", name: "What is a Job Description Analyzer?", acceptedAnswer: { "@type": "Answer", text: "The JD Analyzer extracts key skills, responsibilities, and requirements from any job posting so you know exactly what keywords to include in your resume." } },
          ],
        }) }}
      />
      <div className="sr-only" aria-hidden="false">
        <h1>Free ATS Resume Analyzer &amp; AI Career Tools</h1>
        <p>Check your ATS score for free. AI-powered resume writer, cover letter generator, LinkedIn optimizer, and job description analyzer — everything you need to get hired faster.</p>
        <h2>Free ATS Resume Checker</h2>
        <p>Upload your resume, paste a job description, and get an instant ATS match score. See exactly which keywords are missing and fix them before you apply.</p>
        <h2>AI Resume Writer</h2>
        <p>Instantly rewrite your resume for any job description. Our AI adds missing keywords, improves formatting, and boosts your ATS score automatically.</p>
        <h2>Cover Letter Generator</h2>
        <p>Generate personalized, recruiter-ready cover letters in seconds. Just enter the job title and company — the AI handles the rest.</p>
        <h2>LinkedIn Profile Optimizer</h2>
        <p>AI rewrites your LinkedIn headline and About section with the right keywords to rank higher in recruiter searches and get 40x more profile views.</p>
        <h2>Job Description Analyzer</h2>
        <p>Extract key skills, responsibilities, and requirements from any job posting automatically. Know exactly what to include in your resume to pass ATS filters.</p>
      </div>
    </>
  );

  if (booting) return (
    <>
      {HomepageSeoShell}
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #e6faf5 0%, #fef9f0 60%, #fde8e8 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "Inter, -apple-system, sans-serif", gap: "20px" }}>
        <div style={{ position: "relative", width: "52px", height: "52px" }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "4px solid #d1fae5" }} />
          <div style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "4px solid transparent", borderTopColor: "#059669", animation: "spin 0.8s linear infinite" }} />
        </div>
        <div style={{ textAlign: "center" }}>
          <p style={{ fontSize: "16px", fontWeight: 700, color: "#059669", margin: "0 0 4px" }}>Upgrade Your Resume</p>
          <p style={{ fontSize: "13px", color: "#9ca3af", margin: 0 }}>Loading your dashboard...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    </>
  );
  if (!user) return (
    <>
      {HomepageSeoShell}
      {toast && <div style={{ position:"fixed", top:"16px", left:"50%", transform:"translateX(-50%)", zIndex:9999, padding:"10px 20px", borderRadius:"12px", fontSize:"13px", fontWeight:600, background:"#fff", border:"1.5px solid #059669", color:"#059669", boxShadow:"0 4px 20px rgba(5,150,105,0.15)", whiteSpace:"nowrap", maxWidth:"90vw", textAlign:"center" }}>{toast}</div>}
      <LandingPage onLogin={login} />
    </>
  );

  const inp: any = { background: "#fff", border: "1.5px solid #d1fae5", color: "#111827", borderRadius: "10px", padding: "12px 14px", width: "100%", fontSize: "14px", outline: "none", fontFamily: "inherit", boxSizing: "border-box" };

  const navItems = [
    { id: "dashboard", label: "👤 My Dashboard", locked: false },
    { id: "ats", label: "🔍 ATS Analyzer", locked: false },
    { id: "resume", label: "✍️ AI Resume Writer", locked: false },
    { id: "cover", label: "📝 Cover Letter", locked: false },
    { id: "linkedin", label: "💼 LinkedIn Optimizer", locked: false },
    { id: "templates", label: "📄 Resume Templates", locked: false },
    { id: "jdanalyzer", label: "🎯 JD Analyzer", locked: false },
    { id: "interview", label: "🎤 Interview Prep", locked: false },
    { id: "billing", label: "💳 Billing & Plans", locked: false },
  ];

  return (
    <>
      {/* ── SEO shell also included here for authenticated users ── */}
      {HomepageSeoShell}
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }
        .page-bg { min-height: 100vh; background: linear-gradient(135deg, #e6faf5 0%, #fef9f0 60%, #fde8e8 100%); font-family: 'Inter', -apple-system, sans-serif; }
        .container { max-width: 1200px; margin: 0 auto; padding: 16px; }

        /* Header */
        .header { background: #fff; border-radius: 14px; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border: 1px solid #d1fae5; box-shadow: 0 2px 12px rgba(5,150,105,0.08); }
        .logo { font-size: 22px; font-weight: 700; }
        .logo-n { color: #059669; }
        .logo-c { color: #111827; }
        .logo-l { color: #f97316; }
        .logo-sub { font-size: 11px; color: #9ca3af; margin-top: 1px; }
        .header-right { display: flex; gap: 8px; align-items: center; }
        .hamburger { display: none; background: none; border: none; cursor: pointer; padding: 6px; font-size: 22px; color: #059669; }

        /* Sidebar overlay */
        .sidebar-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.3); z-index: 40; }
        .sidebar-overlay.open { display: block; }

        /* Sidebar */
        .sidebar { background: #fff; border-radius: 14px; padding: 16px 12px; border: 1px solid #d1fae5; box-shadow: 0 2px 12px rgba(5,150,105,0.06); }
        .sidebar-label { font-size: 10px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px; padding-left: 8px; }
        .nav-btn { width: 100%; text-align: left; padding: 10px 12px; border-radius: 10px; font-size: 13px; margin-bottom: 4px; background: transparent; color: #374151; border: none; cursor: pointer; display: flex; justify-content: space-between; align-items: center; transition: all 0.15s; }
        .nav-btn.active { background: #059669; color: #fff; font-weight: 600; }
        .nav-btn.locked { color: #d1d5db; }

        /* Layout */
        .main-grid { display: grid; grid-template-columns: 220px 1fr; gap: 16px; }

        /* Cards */
        .card { background: rgba(255,255,255,0.92); border-radius: 16px; border: 1px solid #d1fae5; padding: 20px; box-shadow: 0 2px 12px rgba(5,150,105,0.06); }
        .card-title { font-size: 20px; font-weight: 700; color: #059669; margin-bottom: 16px; }

        /* ATS grid */
        .ats-grid { display: grid; grid-template-columns: 1fr 320px; gap: 16px; }

        /* Upload zone */
        .upload-zone { border: 2px dashed #6ee7b7; border-radius: 12px; padding: 20px; text-align: center; background: rgba(255,255,255,0.7); cursor: pointer; margin-bottom: 16px; }

        /* Buttons */
        .btn-primary { padding: 11px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; background: #059669; color: #fff; border: none; cursor: pointer; }
        .btn-outline { padding: 11px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; background: #fff; color: #059669; border: 1.5px solid #059669; cursor: pointer; }
        .btn-ghost { padding: 11px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; background: #fef9f0; color: #9ca3af; border: 1px solid #e5e7eb; cursor: pointer; }
        .btn-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }

        /* Score */
        .score-section { display: flex; flex-direction: column; gap: 14px; }
        .score-center { text-align: center; }

        /* Strip */
        .status-strip { border-radius: 10px; padding: 10px 14px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; margin-bottom: 14px; }

        /* Billing grid */
        .billing-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .plan-card { background: #fff; border-radius: 14px; padding: 18px; }
        
        /* Mobile adjustments */
        @media (max-width: 768px) {
          .tmpl-gallery { grid-template-columns: 1fr 1fr; }
          .tmpl-form-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 480px) {
          .tmpl-gallery { grid-template-columns: 1fr; }
        }

        /* Help tabs */
        .help-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }

        /* Toast */
        .toast { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 999; padding: 10px 20px; border-radius: 12px; font-size: 13px; font-weight: 600; background: #fff; border: 1.5px solid #059669; color: #059669; box-shadow: 0 4px 20px rgba(5,150,105,0.15); white-space: nowrap; }

        /* MOBILE */
        @media (max-width: 768px) {
          .hamburger { display: block; }
          .user-name { display: none; }
          .main-grid { grid-template-columns: 1fr; }

          .sidebar {
            position: fixed; top: 0; left: -280px; width: 260px; height: 100vh;
            z-index: 50; border-radius: 0; transition: left 0.25s ease;
            overflow-y: auto; padding-top: 24px;
          }
          .sidebar.open { left: 0; }

          .ats-grid { grid-template-columns: 1fr; }
          .billing-grid { grid-template-columns: 1fr; }
          .btn-3 { grid-template-columns: 1fr 1fr; }
          .btn-3 .btn-primary { grid-column: 1 / -1; }

          .logo { font-size: 18px; }
          .container { padding: 12px; }
          .card { padding: 16px; }
          .header { padding: 12px 14px; }
          .status-strip { font-size: 12px; }
          .toast { font-size: 12px; max-width: 90vw; white-space: normal; text-align: center; }
        }

        @media (max-width: 480px) {
          .billing-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="page-bg">
        {toast && <div className="toast">{toast}</div>}

        {/* Idle timeout warning modal */}
        {showIdleWarning && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 9998, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ background: "#fff", borderRadius: "18px", padding: "36px 32px", maxWidth: "380px", width: "90%", textAlign: "center", boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}>
              <div style={{ fontSize: "44px", marginBottom: "14px" }}>⏱️</div>
              <p style={{ fontSize: "18px", fontWeight: 700, color: "#111827", margin: "0 0 10px" }}>Session Expiring</p>
              <p style={{ fontSize: "14px", color: "#6b7280", margin: "0 0 8px" }}>You'll be logged out due to inactivity in</p>
              <p style={{ fontSize: "36px", fontWeight: 800, color: idleCountdown <= 30 ? "#e11d48" : "#059669", margin: "0 0 24px" }}>{idleCountdown}s</p>
              <button
                onClick={() => { stampActivity(); setShowIdleWarning(false); }}
                style={{ background: "#059669", color: "#fff", border: "none", borderRadius: "10px", padding: "12px 36px", fontSize: "15px", fontWeight: 700, cursor: "pointer", width: "100%" }}
              >
                Stay Logged In
              </button>
            </div>
          </div>
        )}

        {/* Scan limit modal */}
        {showScanLimitModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 9998, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
            <div style={{ background: "#fff", borderRadius: "20px", padding: "32px 28px", maxWidth: "400px", width: "100%", textAlign: "center", boxShadow: "0 24px 64px rgba(0,0,0,0.25)" }}>
              <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "#fff7ed", border: "2px solid #fed7aa", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 18px", fontSize: "28px" }}>🔒</div>
              <p style={{ fontSize: "20px", fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>Free Scan Limit Reached</p>
              <p style={{ fontSize: "14px", color: "#6b7280", margin: "0 0 6px", lineHeight: 1.6 }}>You've used all <strong>3 free scans</strong> this month.</p>
              <p style={{ fontSize: "13px", color: "#9ca3af", margin: "0 0 24px" }}>Resets on the 1st of next month — or upgrade now for unlimited scans.</p>
              {/* Progress bar */}
              <div style={{ background: "#f1f5f9", borderRadius: "8px", height: "8px", marginBottom: "24px", overflow: "hidden" }}>
                <div style={{ height: "100%", width: "100%", background: "linear-gradient(90deg, #f97316, #ef4444)", borderRadius: "8px" }} />
              </div>
              <button onClick={() => { setShowScanLimitModal(false); switchTab("billing"); }} style={{ width: "100%", padding: "13px", borderRadius: "12px", fontSize: "15px", fontWeight: 700, color: "#fff", background: "linear-gradient(135deg,#059669,#047857)", border: "none", cursor: "pointer", marginBottom: "10px", boxShadow: "0 4px 14px rgba(5,150,105,0.35)" }}>
                Upgrade to Pro — ₹299/month →
              </button>
              <button onClick={() => setShowScanLimitModal(false)} style={{ width: "100%", padding: "11px", borderRadius: "12px", fontSize: "13px", fontWeight: 600, color: "#6b7280", background: "#f9fafb", border: "1px solid #e5e7eb", cursor: "pointer" }}>
                Maybe Later
              </button>
            </div>
          </div>
        )}

        {/* Sidebar overlay */}
        <div className={`sidebar-overlay ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} />

        <div className="container">

          {/* Header */}
          <header className="header">
            <div>
              <div className="logo">
                <span className="logo-n">Upgrade </span>
                <span className="logo-c">Your </span>
                <span className="logo-l">Resume</span>
              </div>
              <div className="logo-sub">AI Powered Career Suite</div>
            </div>
            <div className="header-right">
              {user ? (
                <>
                  <div className="user-name" style={{ fontSize: "13px", fontWeight: 600, color: "#059669", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", padding: "6px 12px" }}>
                    {user.displayName?.split(" ")[0] || user.email}
                    {isPro && <span style={{ marginLeft: "5px", color: "#f97316" }}>⭐</span>}
                  </div>
                  <button onClick={logout} style={{ fontSize: "13px", fontWeight: 600, color: "#fff", background: "#f97316", border: "none", borderRadius: "8px", padding: "7px 14px", cursor: "pointer" }}>Logout</button>
                </>
              ) : (
                <>
                  <button onClick={login} style={{ fontSize: "13px", fontWeight: 600, color: "#374151", background: "#fff", border: "1.5px solid #374151", borderRadius: "8px", padding: "7px 12px", cursor: "pointer" }}>Sign in</button>
                  <button onClick={login} style={{ fontSize: "13px", fontWeight: 600, color: "#fff", background: "#059669", border: "none", borderRadius: "8px", padding: "7px 14px", cursor: "pointer" }}>Get Started</button>
                </>
              )}
              <button className="hamburger" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
            </div>
          </header>

          {/* Main */}
          <div className="main-grid">

            {/* Sidebar */}
            <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", padding: "0 4px" }}>
                <p className="sidebar-label" style={{ margin: 0 }}>Menu</p>
                <button onClick={() => setSidebarOpen(false)} style={{ display: "none", background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6b7280" }} className="close-btn">✕</button>
              </div>
              {navItems.map((item) => (
                <button key={item.id} className={`nav-btn ${tab === item.id ? "active" : ""} ${item.locked ? "locked" : ""}`}
                  onClick={() => handleLockedTab(item.id as TabType)}>
                  <span>{item.label}</span>
                  {item.locked && <span style={{ fontSize: "11px" }}>🔒</span>}
                </button>
              ))}
              <a href="/blog" style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%", textAlign: "left", padding: "10px 12px", borderRadius: "10px", border: "none", background: "none", fontSize: "13px", fontWeight: 500, color: "#374151", textDecoration: "none", cursor: "pointer", marginTop: "4px" }}>
                📰 Blog &amp; Tips
              </a>
              <button className={`nav-btn ${tab === "help" ? "active" : ""}`}
                onClick={() => handleLockedTab("help" as TabType)}
                style={{ marginTop: "4px" }}>
                <span>❓ Help &amp; Tutorials</span>
              </button>
              {user && (
                <div style={{ marginTop: "16px", padding: "12px", borderRadius: "10px", background: isPro ? "#f0fdf4" : "#fef9f0", border: `1px solid ${isPro ? "#bbf7d0" : scansUsed >= scanLimit ? "#fecdd3" : "#fed7aa"}` }}>
                  <p style={{ fontSize: "11px", fontWeight: 700, color: isPro ? "#059669" : scansUsed >= scanLimit ? "#e11d48" : "#f97316", margin: "0 0 6px" }}>
                    {isPro ? "⭐ Pro Active" : scansUsed >= scanLimit ? "❌ Limit Reached" : "Free Plan"}
                  </p>
                  {!isPro && (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                        <span style={{ fontSize: "10px", color: "#6b7280" }}>Scans used</span>
                        <span style={{ fontSize: "10px", fontWeight: 700, color: scansUsed >= scanLimit ? "#e11d48" : "#f97316" }}>{scansUsed}/{scanLimit}</span>
                      </div>
                      <div style={{ height: "5px", background: "#e5e7eb", borderRadius: "10px", overflow: "hidden", marginBottom: "6px" }}>
                        <div style={{ height: "100%", width: `${Math.min(100, (scansUsed / scanLimit) * 100)}%`, background: scansUsed >= scanLimit ? "linear-gradient(90deg,#f97316,#ef4444)" : "linear-gradient(90deg,#059669,#34d399)", borderRadius: "10px", transition: "width 0.4s ease" }} />
                      </div>
                      {scansUsed >= scanLimit
                        ? <button onClick={() => switchTab("billing")} style={{ width: "100%", fontSize: "10px", fontWeight: 700, color: "#fff", background: "#f97316", border: "none", borderRadius: "6px", padding: "5px", cursor: "pointer" }}>Upgrade →</button>
                        : <p style={{ fontSize: "10px", color: "#9ca3af", margin: 0 }}>{scanLimit - scansUsed} scan{scanLimit - scansUsed !== 1 ? "s" : ""} remaining</p>
                      }
                    </>
                  )}
                  {isPro && <p style={{ fontSize: "10px", color: "#059669", margin: 0 }}>Unlimited scans · {scansUsed} used</p>}
                </div>
              )}
            </aside>

            {/* Content */}
            <section>

              {/* ATS Tab */}
              {tab === "ats" && (
                <div>
                  {user && isPro && (
                    <div className="status-strip" style={{ background: "rgba(255,255,255,0.9)", border: "1px solid #a7f3d0" }}>
                      <span style={{ color: "#059669" }}>✅ Pro {userPlan === "quarterly" ? "Quarterly" : userPlan === "annual" ? "Annual" : "Monthly"}{proValidTill ? ` · Valid till ${proValidTill}` : ""}</span>
                      <span style={{ color: "#f97316", fontWeight: 600 }}>{scansUsed} scans</span>
                    </div>
                  )}
                  {user && !isPro && (
                    <div style={{ background: scansUsed >= scanLimit ? "#fff1f2" : "rgba(255,255,255,0.9)", border: `1px solid ${scansUsed >= scanLimit ? "#fecdd3" : "#a7f3d0"}`, borderRadius: "10px", padding: "10px 14px", marginBottom: "14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                        <span style={{ fontSize: "13px", fontWeight: 600, color: scansUsed >= scanLimit ? "#e11d48" : "#059669" }}>
                          {scansUsed >= scanLimit ? "❌ Free scan limit reached" : `🔍 ${scanLimit - scansUsed} free scan${scanLimit - scansUsed !== 1 ? "s" : ""} remaining`}
                        </span>
                        {scansUsed >= scanLimit
                          ? <button onClick={() => setShowScanLimitModal(true)} style={{ fontSize: "12px", fontWeight: 700, color: "#fff", background: "#f97316", border: "none", borderRadius: "6px", padding: "5px 12px", cursor: "pointer" }}>Upgrade →</button>
                          : <span style={{ fontSize: "12px", color: "#9ca3af" }}>{scansUsed}/{scanLimit} used</span>
                        }
                      </div>
                      <div style={{ height: "5px", background: "#e5e7eb", borderRadius: "10px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${Math.min(100, (scansUsed / scanLimit) * 100)}%`, background: scansUsed >= scanLimit ? "linear-gradient(90deg,#f97316,#ef4444)" : "linear-gradient(90deg,#059669,#34d399)", borderRadius: "10px", transition: "width 0.4s ease" }} />
                      </div>
                    </div>
                  )}

                  <div className="ats-grid">
                    {/* Input card */}
                    <div className="card">
                      <input ref={fileRef} hidden type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png" onChange={(e) => uploadFile(e.target.files?.[0])} />
                      <div className="upload-zone" onClick={() => fileRef.current?.click()}>
                        <div style={{ fontSize: "28px", marginBottom: "6px" }}>📄</div>
                        <p style={{ fontSize: "14px", fontWeight: 600, color: "#059669", margin: "0 0 3px" }}>
                          {uploadStatus === "done" ? uploadFileName : "Upload Resume"}
                        </p>
                        <p style={{ fontSize: "12px", color: "#9ca3af", margin: 0 }}>
                          {uploadStatus === "idle" ? "Tap to browse" : uploadStatus === "uploading" ? "Uploading..." : "✅ Done!"}
                        </p>
                        <div style={{ display: "flex", gap: "6px", justifyContent: "center", marginTop: "8px" }}>
                          {["PDF","DOCX","TXT","JPG"].map(ft => <span key={ft} style={{ fontSize: "10px", padding: "3px 8px", borderRadius: "5px", background: "#fde8d8", color: "#c2410c", fontWeight: 600 }}>{ft}</span>)}
                        </div>
                        {uploadSuccess && (
  <div style={{ marginTop: "10px", padding: "10px 14px", borderRadius: "10px", background: "#f0fdf4", border: "1.5px solid #059669", display: "flex", alignItems: "center", gap: "8px" }}>
    <span style={{ fontSize: "18px" }}>✅</span>
    <span style={{ fontSize: "13px", fontWeight: 600, color: "#059669" }}>Resume uploaded successfully!</span>
  </div>
)}
{uploadProgress > 0 && !uploadSuccess && (
  <div style={{ marginTop: "10px" }}>
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
      <span style={{ fontSize: "12px", color: "#6b7280" }}>Uploading...</span>
      <span style={{ fontSize: "12px", fontWeight: 600, color: "#059669" }}>{uploadProgress}%</span>
    </div>
    <div style={{ height: "6px", background: "#e5e7eb", borderRadius: "10px", overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${uploadProgress}%`, background: "linear-gradient(90deg, #059669, #34d399)", borderRadius: "10px", transition: "width 0.3s ease" }}></div>
    </div>
  </div>
)}
                      </div>

                      <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Resume Text</p>
                      <textarea rows={6} value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Or paste your resume text here..." style={{ ...inp, resize: "vertical", marginBottom: "12px" }} />
                      <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Job Description</p>
                      <textarea rows={6} value={job} onChange={(e) => setJob(e.target.value)} placeholder="Paste the job description here..." style={{ ...inp, resize: "vertical", marginBottom: "16px" }} />
                      <div className="btn-3">
                        <button className="btn-primary" onClick={analyze} disabled={!resume.trim()||!job.trim()} style={{ opacity: (!resume.trim()||!job.trim()) ? 0.5 : 1 }}>
                          {loading ? "Analyzing..." : "Analyze"}
                        </button>
                        <button className="btn-outline" onClick={() => exportPdf()} disabled={score===0} style={{ opacity: score===0 ? 0.5 : 1 }}>PDF</button>
                        <button className="btn-ghost" onClick={clearAll}>Clear</button>
                      </div>
                    </div>

                    {/* Score card */}
                    <div className="card score-section">
                      <div className="score-center">
                        <div style={{ width: "130px", height: "130px", borderRadius: "50%", background: `conic-gradient(${ring} ${angle}deg,#e5e7eb ${angle}deg)`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto" }}>
                          <div style={{ width: "94px", height: "94px", borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <span style={{ fontSize: "26px", fontWeight: 700, color: ring }}>{score}%</span>
                          </div>
                        </div>
                        <p style={{ fontSize: "12px", color: "#9ca3af", marginTop: "8px", fontWeight: 500 }}>ATS Score</p>
                        {score > 0 && (
                          <span style={{ fontSize: "11px", fontWeight: 600, padding: "3px 12px", borderRadius: "20px", background: score>=70?"#d1fae5":score>=40?"#fde8d8":"#fee2e2", color: score>=70?"#059669":score>=40?"#c2410c":"#dc2626" }}>
                            {score>=70?"Strong Match":score>=40?"Moderate Match":"Needs Improvement"}
                          </span>
                        )}
                      </div>

                      {/* ATS Score Context Card */}
                      {score > 0 && (
                        <div style={{ padding: "14px", borderRadius: "12px", background: score>=70?"#f0fdf4":score>=40?"#fff7ed":"#fff1f2", border: `1px solid ${score>=70?"#bbf7d0":score>=40?"#fed7aa":"#fecdd3"}` }}>
                          <p style={{ fontSize: "12px", fontWeight: 700, color: score>=70?"#059669":score>=40?"#c2410c":"#dc2626", margin: "0 0 6px" }}>
                            {score>=70?"✅ Your resume is likely reaching recruiters":score>=40?"⚠️ Your resume may be getting filtered out":"❌ High risk — ATS will likely auto-reject this"}
                          </p>
                          <p style={{ fontSize: "11px", color: "#6b7280", margin: "0 0 10px", lineHeight: 1.55 }}>
                            {score>=70
                              ? "Good keyword alignment. Focus on adding missing keywords to push toward 85%+ for best results."
                              : score>=40
                              ? "Your resume passes some filters but will lose to better-optimized candidates. Add the missing keywords below."
                              : "Most companies' ATS will reject this before a recruiter reads it. Add the missing keywords immediately."}
                          </p>
                          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                            {[
                              { range: "0–39%", label: "Auto-rejected by ATS", color: "#dc2626", active: score < 40 },
                              { range: "40–69%", label: "May pass, needs work", color: "#c2410c", active: score >= 40 && score < 70 },
                              { range: "70–100%", label: "Strong — reaches recruiter", color: "#059669", active: score >= 70 },
                            ].map((r) => (
                              <div key={r.range} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "4px 8px", borderRadius: "6px", background: r.active ? `${r.color}18` : "transparent" }}>
                                <span style={{ fontSize: "10px", fontWeight: 700, color: r.color, minWidth: "42px" }}>{r.range}</span>
                                <span style={{ fontSize: "10px", color: r.active ? r.color : "#9ca3af", fontWeight: r.active ? 600 : 400 }}>{r.label}</span>
                                {r.active && <span style={{ fontSize: "10px", marginLeft: "auto" }}>👈 You</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Share My Score */}
                      {score > 0 && (
                        <div style={{ background: "linear-gradient(135deg,rgba(5,150,105,0.07),rgba(16,185,129,0.04))", border: "1px solid rgba(5,150,105,0.2)", borderRadius: "14px", padding: "14px 14px 12px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "10px" }}>
                            <div style={{ width: "24px", height: "24px", borderRadius: "6px", background: "linear-gradient(135deg,#059669,#10b981)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px" }}>📤</div>
                            <p style={{ fontSize: "12px", fontWeight: 700, color: "#059669", textTransform: "uppercase", letterSpacing: "0.07em", margin: 0 }}>Share Your Score</p>
                          </div>
                          <p style={{ fontSize: "11px", color: "#6b7280", margin: "0 0 10px", lineHeight: 1.5 }}>
                            Share a <strong>branded score card</strong> — beautiful, professional image with your ATS score, keywords & brand.
                          </p>
                          {/* Primary: WhatsApp branded image card */}
                          <button
                            onClick={() => shareScoreCard("whatsapp")}
                            disabled={shareLoading !== null}
                            style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, border: "none", cursor: shareLoading !== null ? "wait" : "pointer", marginBottom: "7px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", background: "linear-gradient(135deg,#059669,#16a34a)", color: "#fff", boxShadow: "0 4px 14px rgba(5,150,105,0.3)", transition: "opacity 0.2s", opacity: shareLoading !== null ? 0.6 : 1 }}>
                            {shareLoading === "whatsapp" ? (
                              <><span style={{ fontSize: "15px" }}>⏳</span> Generating card…</>
                            ) : (
                              <><span style={{ fontSize: "15px" }}>📱</span> Share Score Card on WhatsApp</>
                            )}
                          </button>
                          {/* Secondary: Twitter / X branded image card */}
                          <button
                            onClick={() => shareScoreCard("twitter")}
                            disabled={shareLoading !== null}
                            style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, border: "none", cursor: shareLoading !== null ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", background: shareLoading === "twitter" ? "#333" : "#0f0f0f", color: "#fff", boxShadow: "0 4px 14px rgba(0,0,0,0.35)", transition: "opacity 0.2s", opacity: shareLoading !== null ? 0.6 : 1 }}>
                            {shareLoading === "twitter" ? (
                              <><span style={{ fontSize: "15px" }}>⏳</span> Generating card…</>
                            ) : (
                              <><span style={{ fontFamily: "serif", fontWeight: 900, fontSize: "16px", letterSpacing: "-0.5px" }}>𝕏</span> Post Score Card on X / Twitter</>
                            )}
                          </button>
                        </div>
                      )}

                      <KwBox title="Matched" data={result.matched} color="#059669" tagBg="#d1fae5" tagColor="#065f46" />
                      <KwBox title="Missing" data={result.missing} color="#dc2626" tagBg="#fee2e2" tagColor="#991b1b" />
                      <KwBox title="Suggestions" data={result.suggestions} color="#f97316" tagBg="#fde8d8" tagColor="#c2410c" isList />

                      <div>
                        <p style={{ fontSize: "12px", fontWeight: 600, color: "#059669", marginBottom: "8px" }}>History</p>
                        <div style={{ maxHeight: "200px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
                          {history.map((h) => (
                            <div key={h.id} style={{ background: "rgba(255,255,255,0.8)", borderRadius: "10px", border: "1px solid #e5e7eb", padding: "10px" }}>
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#9ca3af", marginBottom: "8px" }}>
                                <span>{h.createdAt?.seconds ? new Date(h.createdAt.seconds*1000).toLocaleDateString() : "Saved"}</span>
                                <span style={{ fontWeight: 600, color: "#059669" }}>{h.score}%</span>
                              </div>
                              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
                                <button onClick={() => { loadReport(h); }} style={{ padding: "6px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, background: "#059669", color: "#fff", border: "none", cursor: "pointer" }}>📂</button>
                                <button onClick={() => exportPdf(h)} style={{ padding: "6px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, background: "#fde8d8", color: "#c2410c", border: "none", cursor: "pointer" }}>⬇ PDF</button>
                                <button onClick={() => removeReport(h.id)} style={{ padding: "6px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, background: "#fee2e2", color: "#dc2626", border: "none", cursor: "pointer" }}>
                                  {actionLoading===`delete-${h.id}` ? "..." : "🗑"}
                                </button>
                              </div>
                            </div>
                          ))}
                          {history.length === 0 && <p style={{ fontSize: "12px", color: "#9ca3af", textAlign: "center", padding: "12px 0" }}>No reports yet</p>}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "resume" && (
                <div className="card">
                  <p className="card-title">AI Resume Writer</p>
                  <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Paste weak bullet point</p>
                  <textarea rows={4} value={resumeLine} onChange={(e) => setResumeLine(e.target.value)} placeholder="e.g. Managed team and handled projects..." style={{ ...inp, resize: "vertical", marginBottom: "12px" }} />
                  <button className="btn-primary" onClick={improveResume} style={{ marginBottom: "12px" }}>Improve Bullet</button>
                  <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Improved Result</p>
                  <BlurWrap blurred={resumeBlur} onUpgrade={() => switchTab("billing")}>
                    <textarea rows={6} value={resumeOutput} readOnly style={{ width: "100%", background: "#f9fafb", border: "1.5px solid #d1fae5", borderRadius: "10px", padding: "12px 14px", fontSize: "14px", outline: "none", fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" }} />
                  </BlurWrap>
                </div>
              )}

              {tab === "cover" && (
                <div className="card">
                  <p className="card-title">Cover Letter Writer</p>
                  <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Job Role</p>
                  <input value={coverRole} onChange={(e) => setCoverRole(e.target.value)} placeholder="e.g. Software Engineer" style={{ ...inp, marginBottom: "12px" }} />
                  <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Company Name</p>
                  <input value={coverCompany} onChange={(e) => setCoverCompany(e.target.value)} placeholder="e.g. Google" style={{ ...inp, marginBottom: "12px" }} />
                  <button className="btn-primary" onClick={generateCover} style={{ marginBottom: "12px" }}>Generate Cover Letter</button>
                  <BlurWrap blurred={coverBlur} onUpgrade={() => switchTab("billing")}>
                    <textarea rows={10} value={coverOutput} readOnly style={{ width: "100%", background: "#f9fafb", border: "1.5px solid #d1fae5", borderRadius: "10px", padding: "12px 14px", fontSize: "14px", outline: "none", fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" }} />
                  </BlurWrap>
                </div>
              )}

              {tab === "linkedin" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {/* Quick Optimizer */}
                  <div className="card">
                    <p className="card-title">LinkedIn Optimizer</p>
                    <p style={{ fontSize: "11px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "6px" }}>Target Role</p>
                    <input value={linkedinRole} onChange={(e) => setLinkedinRole(e.target.value)} placeholder="e.g. Frontend Developer" style={{ ...inp, marginBottom: "12px" }} />
                    <button className="btn-primary" onClick={generateLinkedin} style={{ marginBottom: "12px" }}>Generate Headline & About</button>
                    {linkedinOutput && (
                      <BlurWrap blurred={linkedinBlur} onUpgrade={() => switchTab("billing")}>
                        <textarea rows={10} value={linkedinOutput} readOnly style={{ width: "100%", background: "#f9fafb", border: "1.5px solid #d1fae5", borderRadius: "10px", padding: "12px 14px", fontSize: "14px", outline: "none", fontFamily: "inherit", boxSizing: "border-box", resize: "vertical", marginBottom: "8px" }} />
                        <button onClick={() => { navigator.clipboard.writeText(linkedinOutput); showToast("Copied!"); }} style={{ fontSize: "12px", fontWeight: 600, color: "#059669", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", padding: "7px 14px", cursor: "pointer" }}>📋 Copy All</button>
                      </BlurWrap>
                    )}
                  </div>

                  {/* Full Profile Export */}
                  <div className="card">
                    <p className="card-title">Full Profile Export</p>
                    <p style={{ fontSize: "13px", color: "#6b7280", marginBottom: "16px" }}>Generate all LinkedIn sections from your resume — headline, about, experience bullets, and skills list. Copy-paste each section directly into LinkedIn.</p>
                    {!resume.trim() && (
                      <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#fff7ed", border: "1px solid #fed7aa", marginBottom: "14px" }}>
                        <p style={{ fontSize: "13px", fontWeight: 600, color: "#c2410c", margin: 0 }}>⚠️ Upload your resume in the ATS tab first</p>
                      </div>
                    )}
                    <button className="btn-primary" onClick={generateLinkedInExport} disabled={linkedinExportLoading || !resume.trim()} style={{ marginBottom: "16px", opacity: !resume.trim() ? 0.5 : 1 }}>
                      {linkedinExportLoading ? "Generating..." : "🚀 Generate Full LinkedIn Profile"}
                    </button>
                    {linkedinExportOutput && (
                      <BlurWrap blurred={linkedinExportBlur} onUpgrade={() => switchTab("billing")}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                          {linkedinExportOutput.split(/\n(?=HEADLINE:|ABOUT:|EXPERIENCE BULLETS:|SKILLS:)/).map((section, i) => {
                            const lines = section.trim().split("\n");
                            const header = lines[0];
                            const body = lines.slice(1).join("\n").trim();
                            if (!body) return null;
                            return (
                              <div key={i} style={{ background: "#f9fafb", borderRadius: "10px", border: "1px solid #e5e7eb", overflow: "hidden" }}>
                                <div style={{ background: "#059669", padding: "8px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#fff" }}>{header}</span>
                                  <button onClick={() => { navigator.clipboard.writeText(body); showToast("Copied!"); }} style={{ fontSize: "11px", fontWeight: 600, color: "#d1fae5", background: "rgba(255,255,255,0.15)", border: "none", borderRadius: "6px", padding: "4px 10px", cursor: "pointer" }}>📋 Copy</button>
                                </div>
                                <pre style={{ margin: 0, padding: "12px 14px", fontSize: "12px", color: "#374151", whiteSpace: "pre-wrap", fontFamily: "inherit", lineHeight: "1.6" }}>{body}</pre>
                              </div>
                            );
                          })}
                        </div>
                      </BlurWrap>
                    )}
                  </div>
                </div>
              )}

              {tab === "jdanalyzer" && (
                <div className="card">
                  <div>
                  <p className="card-title">🎯 Job Description Analyzer</p>
                  <p style={{ fontSize:"13px", color:"#6b7280", marginBottom:"20px" }}>
                    Paste any job description — AI will analyze your resume against it and tell you exactly what to improve.
                  </p>

                  {!resume.trim() && (
                    <div style={{ padding:"14px 16px", borderRadius:"12px", background:"#fff7ed", border:"1px solid #fed7aa", marginBottom:"16px" }}>
                      <p style={{ fontSize:"13px", fontWeight:600, color:"#c2410c", margin:"0 0 6px" }}>⚠️ No resume uploaded</p>
                      <p style={{ fontSize:"12px", color:"#9ca3af", margin:"0 0 10px" }}>Please upload your resume in ATS Analyzer tab first.</p>
                      <button onClick={() => switchTab("ats")} style={{ padding:"8px 16px", borderRadius:"8px", fontSize:"12px", fontWeight:600, background:"#f97316", color:"#fff", border:"none", cursor:"pointer" }}>
                        Go to ATS Analyzer →
                      </button>
                    </div>
                  )}

                  <p style={{ fontSize:"11px", fontWeight:600, color:"#6b7280", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:"6px" }}>Job Description</p>
                  <textarea
                    rows={8}
                    value={jdText}
                    onChange={e => setJdText(e.target.value)}
                    placeholder="Paste the full job description here — include responsibilities, requirements, and qualifications..."
                    style={{ background:"#fff", border:"1.5px solid #d1fae5", color:"#111827", borderRadius:"10px", padding:"12px", width:"100%", fontSize:"13px", outline:"none", fontFamily:"inherit", resize:"vertical", boxSizing:"border-box", marginBottom:"16px" }}
                  />

                  <button
                    onClick={analyzeJD}
                    disabled={jdLoading || !resume.trim()}
                    style={{ padding:"12px 28px", borderRadius:"10px", fontSize:"14px", fontWeight:700, background: resume.trim() ? "#059669" : "#9ca3af", color:"#fff", border:"none", cursor: resume.trim() ? "pointer" : "not-allowed", opacity: jdLoading ? 0.7 : 1, marginBottom:"24px" }}
                  >
                    {jdLoading ? "⏳ Analyzing..." : "🎯 Analyze Job Description"}
                  </button>

                  {jdResult && !jdResult.error && (
                    <div>
                      {/* Match Score */}
                      {(() => {
                        const ms = jdResult.matchScore || 0;
                        const scoreBg = ms >= 70 ? "linear-gradient(135deg,#059669,#34d399)" : ms >= 40 ? "linear-gradient(135deg,#f97316,#fb923c)" : "linear-gradient(135deg,#dc2626,#f87171)";
                        const scoreSubColor = ms >= 70 ? "#d1fae5" : ms >= 40 ? "#fed7aa" : "#fecaca";
                        const scoreLabel = ms >= 70 ? "Strong Match" : ms >= 40 ? "Moderate Match" : ms > 0 ? "Low Match" : "No Match";
                        return (
                      <div style={{ display:"flex", gap:"16px", marginBottom:"20px", flexWrap:"wrap" }}>
                        <div style={{ flex:1, minWidth:"140px", padding:"16px", borderRadius:"12px", background: scoreBg, textAlign:"center" }}>
                          <p style={{ fontSize:"36px", fontWeight:800, color:"#fff", margin:0 }}>{ms}%</p>
                          <p style={{ fontSize:"12px", color: scoreSubColor, margin:"4px 0 0", fontWeight:600 }}>{scoreLabel}</p>
                          <p style={{ fontSize:"11px", color: scoreSubColor, margin:"2px 0 0", opacity:0.8 }}>JD Match Score</p>
                        </div>
                        <div style={{ flex:2, minWidth:"200px", padding:"16px", borderRadius:"12px", background:"#f9fafb", border:"1px solid #e5e7eb" }}>
                          <p style={{ fontSize:"13px", fontWeight:700, color:"#111827", margin:"0 0 4px" }}>{jdResult.jobTitle || "Position"}</p>
                          {jdResult.company && <p style={{ fontSize:"12px", color:"#6b7280", margin:"0 0 8px" }}>{jdResult.company}</p>}
                          <p style={{ fontSize:"12px", color:"#374151", margin:0, lineHeight:1.5 }}>{jdResult.overallVerdict}</p>
                        </div>
                      </div>
                        );
                      })()}

                      {/* Keywords */}
                      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"12px", marginBottom:"16px" }}>
                        <div style={{ padding:"14px", borderRadius:"12px", background:"#fef2f2", border:"1px solid #fca5a5" }}>
                          <p style={{ fontSize:"12px", fontWeight:700, color:"#dc2626", margin:"0 0 10px" }}>❌ Missing Keywords ({jdResult.missingKeywords?.length || 0})</p>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:"6px" }}>
                            {(jdResult.missingKeywords || []).map((kw: string, i: number) => (
                              <span key={i} style={{ fontSize:"11px", padding:"3px 8px", borderRadius:"20px", background:"#fee2e2", color:"#dc2626", fontWeight:600 }}>{kw}</span>
                            ))}
                          </div>
                        </div>
                        <div style={{ padding:"14px", borderRadius:"12px", background:"#f0fdf4", border:"1px solid #86efac" }}>
                          <p style={{ fontSize:"12px", fontWeight:700, color:"#16a34a", margin:"0 0 10px" }}>✅ Present Keywords ({jdResult.presentKeywords?.length || 0})</p>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:"6px" }}>
                            {(jdResult.presentKeywords || []).map((kw: string, i: number) => (
                              <span key={i} style={{ fontSize:"11px", padding:"3px 8px", borderRadius:"20px", background:"#dcfce7", color:"#16a34a", fontWeight:600 }}>{kw}</span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Suggestions */}
                      {jdResult.suggestions?.length > 0 && (
                        <div style={{ padding:"14px", borderRadius:"12px", background:"#eff6ff", border:"1px solid #bfdbfe", marginBottom:"12px" }}>
                          <p style={{ fontSize:"12px", fontWeight:700, color:"#1d4ed8", margin:"0 0 10px" }}>💡 AI Suggestions</p>
                          {jdResult.suggestions.map((s: string, i: number) => (
                            <p key={i} style={{ fontSize:"12px", color:"#1e40af", margin:"0 0 6px", paddingLeft:"12px", borderLeft:"3px solid #3b82f6" }}>{s}</p>
                          ))}
                        </div>
                      )}

                      {/* Resume Tweaks + Section Feedback + Skill Gaps — blurred for free users */}
                      <div style={{ position:"relative", marginTop:"4px" }}>
                        <div style={{ filter: jdResult.isProLocked ? "blur(4px)" : "none", pointerEvents: jdResult.isProLocked ? "none" : "auto" }}>
                          {/* Resume Tweaks */}
                          <div style={{ padding:"14px", borderRadius:"12px", background:"#fff7ed", border:"1px solid #fed7aa", marginBottom:"12px" }}>
                            <p style={{ fontSize:"12px", fontWeight:700, color:"#c2410c", margin:"0 0 10px" }}>✏️ Resume Tweaks</p>
                            {jdResult.isProLocked ? (
                              <>
                                <p style={{ fontSize:"12px", color:"#9a3412", margin:"0 0 6px", paddingLeft:"12px", borderLeft:"3px solid #f97316" }}>Add quantifiable metrics to your experience bullets</p>
                                <p style={{ fontSize:"12px", color:"#9a3412", margin:"0 0 6px", paddingLeft:"12px", borderLeft:"3px solid #f97316" }}>Tailor your summary to match the job requirements</p>
                              </>
                            ) : jdResult.resumeTweaks?.map((t: string, i: number) => (
                              <p key={i} style={{ fontSize:"12px", color:"#9a3412", margin:"0 0 6px", paddingLeft:"12px", borderLeft:"3px solid #f97316" }}>{t}</p>
                            ))}
                          </div>
                          {/* Section Feedback */}
                          <div style={{ padding:"14px", borderRadius:"12px", background:"#f5f3ff", border:"1px solid #ddd6fe", marginBottom:"12px" }}>
                            <p style={{ fontSize:"12px", fontWeight:700, color:"#7c3aed", margin:"0 0 10px" }}>📋 Section Feedback</p>
                            {jdResult.isProLocked ? (
                              <>
                                <div style={{ marginBottom:"8px" }}><span style={{ fontSize:"11px", fontWeight:700, color:"#7c3aed" }}>Summary: </span><span style={{ fontSize:"11px", color:"#4c1d95" }}>Needs more alignment with the target role</span></div>
                                <div style={{ marginBottom:"8px" }}><span style={{ fontSize:"11px", fontWeight:700, color:"#7c3aed" }}>Experience: </span><span style={{ fontSize:"11px", color:"#4c1d95" }}>Add impact metrics to strengthen credibility</span></div>
                                <div><span style={{ fontSize:"11px", fontWeight:700, color:"#7c3aed" }}>Skills: </span><span style={{ fontSize:"11px", color:"#4c1d95" }}>Include more role-specific technical skills</span></div>
                              </>
                            ) : Object.entries(jdResult.sectionFeedback || {}).map(([section, feedback]: any) => (
                              <div key={section} style={{ marginBottom:"8px" }}>
                                <span style={{ fontSize:"11px", fontWeight:700, color:"#7c3aed", textTransform:"capitalize" }}>{section}: </span>
                                <span style={{ fontSize:"11px", color:"#4c1d95" }}>{feedback}</span>
                              </div>
                            ))}
                          </div>
                          {/* Skill Gaps */}
                          <div style={{ padding:"14px", borderRadius:"12px", background:"#fafafa", border:"1px solid #e5e7eb" }}>
                            <p style={{ fontSize:"12px", fontWeight:700, color:"#374151", margin:"0 0 10px" }}>📚 Skill Gaps to Address</p>
                            {jdResult.isProLocked ? (
                              <>
                                <p style={{ fontSize:"12px", color:"#6b7280", margin:"0 0 4px" }}>• Advanced cloud infrastructure skills</p>
                                <p style={{ fontSize:"12px", color:"#6b7280", margin:"0 0 4px" }}>• System design and architecture knowledge</p>
                              </>
                            ) : jdResult.skillGaps?.map((g: string, i: number) => (
                              <p key={i} style={{ fontSize:"12px", color:"#6b7280", margin:"0 0 4px" }}>• {g}</p>
                            ))}
                          </div>
                        </div>

                        {/* Upgrade overlay for free users */}
                        {jdResult.isProLocked && (
                          <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background:"rgba(255,255,255,0.7)", borderRadius:"12px", gap:"12px" }}>
                            <div style={{ background:"linear-gradient(135deg,#f97316,#fb923c)", borderRadius:"12px", padding:"20px 28px", textAlign:"center", boxShadow:"0 4px 20px rgba(249,115,22,0.3)" }}>
                              <p style={{ fontSize:"18px", margin:"0 0 6px" }}>🔒</p>
                              <p style={{ fontSize:"14px", fontWeight:700, color:"#fff", margin:"0 0 4px" }}>Pro Feature</p>
                              <p style={{ fontSize:"12px", color:"#fed7aa", margin:"0 0 14px" }}>Resume Tweaks, Section Feedback & Skill Gaps</p>
                              <button onClick={() => switchTab("billing")} style={{ padding:"9px 22px", borderRadius:"8px", fontSize:"13px", fontWeight:700, background:"#fff", color:"#f97316", border:"none", cursor:"pointer" }}>
                                Upgrade to Pro →
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {!jdResult.isProLocked && (
                        <div
                          onClick={downloadJDPdf}
                          style={{ marginTop:"16px", marginRight:"10px", padding:"10px 20px", borderRadius:"9px", fontSize:"13px", fontWeight:600, background:"#059669", color:"#fff", cursor:"pointer", display:"inline-block" }}
                        >
                          📄 Download PDF Report
                        </div>
                      )}
                      <button
                        onClick={() => { setJdResult(null); setJdText(""); }}
                        style={{ marginTop:"16px", padding:"10px 20px", borderRadius:"9px", fontSize:"13px", fontWeight:600, background:"#f3f4f6", color:"#374151", border:"1px solid #e5e7eb", cursor:"pointer" }}
                      >
                        🔄 Analyze Another JD
                      </button>
                    </div>
                  )}
                  </div>
                </div>
              )}
              {tab === "interview" && (
                <div className="card">
                  <p className="card-title">🎤 Interview Prep</p>
                  <p style={{ fontSize: "13px", color: "#6b7280", marginBottom: "16px" }}>
                    Paste a job description and get AI-generated technical, behavioral, and company-specific interview questions with answer tips.
                  </p>
                  {jdText.trim() && !interviewJD && (
                    <div style={{ padding: "10px 14px", borderRadius: "10px", background: "#f0fdf4", border: "1px solid #bbf7d0", marginBottom: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "12px", color: "#059669", fontWeight: 600 }}>JD from Analyzer available</span>
                      <button onClick={() => setInterviewJD(jdText)} style={{ fontSize: "11px", fontWeight: 700, color: "#fff", background: "#059669", border: "none", borderRadius: "6px", padding: "5px 10px", cursor: "pointer" }}>Use it →</button>
                    </div>
                  )}
                  <textarea
                    rows={5}
                    value={interviewJD}
                    onChange={(e) => setInterviewJD(e.target.value)}
                    placeholder="Paste the job description here..."
                    style={{ ...inp, marginBottom: "12px", resize: "vertical" }}
                  />
                  <button className="btn-primary" onClick={generateInterviewQuestions} disabled={interviewLoading} style={{ marginBottom: "20px" }}>
                    {interviewLoading ? "Generating questions..." : "Generate Interview Questions"}
                  </button>

                  {interviewResult && !interviewResult.raw && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {interviewResult.role && (
                        <div style={{ background: "linear-gradient(135deg, #059669, #047857)", borderRadius: "12px", padding: "14px 18px", color: "#fff" }}>
                          <p style={{ margin: 0, fontSize: "15px", fontWeight: 700 }}>{interviewResult.role}{interviewResult.company ? ` — ${interviewResult.company}` : ""}</p>
                          <p style={{ margin: "4px 0 0", fontSize: "12px", opacity: 0.8 }}>Interview Preparation Guide</p>
                        </div>
                      )}

                      {[
                        { key: "technical", label: "⚙️ Technical Questions", color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
                        { key: "behavioral", label: "💡 Behavioral Questions (STAR)", color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
                        { key: "companyQ", label: "🏢 Company-Specific Questions", color: "#b45309", bg: "#fffbeb", border: "#fde68a" },
                      ].map(({ key, label, color, bg, border }) => {
                        const questions: any[] = interviewResult[key] || [];
                        if (!questions.length) return null;
                        return (
                          <div key={key} style={{ background: bg, borderRadius: "12px", border: `1px solid ${border}`, overflow: "hidden" }}>
                            <p style={{ margin: 0, padding: "10px 16px", fontSize: "13px", fontWeight: 700, color, borderBottom: `1px solid ${border}` }}>{label}</p>
                            <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                              {questions.map((q: any, i: number) => (
                                <div key={i} style={{ padding: "12px 16px", borderBottom: i < questions.length - 1 ? `1px solid ${border}` : "none" }}>
                                  <p style={{ margin: "0 0 6px", fontSize: "13px", fontWeight: 600, color: "#111827" }}>Q{i + 1}. {q.question}</p>
                                  {q.tip && <p style={{ margin: 0, fontSize: "12px", color: "#6b7280", fontStyle: "italic" }}>💬 {q.tip}</p>}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {interviewResult?.raw && (
                    <pre style={{ background: "#f9fafb", borderRadius: "10px", padding: "14px", fontSize: "12px", color: "#374151", whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{interviewResult.raw}</pre>
                  )}
                </div>
              )}

              {tab === "billing" && (
                <div className="card">
                  <p className="card-title">Billing & Plans</p>

                  {!isPro && (
                    <div style={{ marginBottom: "16px", padding: "12px 14px", background: "#f0fdf4", borderRadius: "10px", border: "1px solid #d1fae5" }}>
                      <p style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 700, color: "#374151" }}>🎟️ Have a coupon code?</p>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <input
                          value={couponCode}
                          onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponResult(null); }}
                          placeholder="Enter coupon code"
                          style={{ flex: 1, minWidth: "160px", padding: "8px 12px", borderRadius: "8px", border: "1px solid #d1fae5", fontSize: "13px", fontWeight: 600, letterSpacing: "0.05em", outline: "none" }}
                        />
                        <button onClick={() => applyCoupon(selectedPlan)} disabled={couponLoading}
                          style={{ padding: "8px 16px", borderRadius: "8px", background: "#059669", color: "#fff", border: "none", fontSize: "12px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                          {couponLoading ? "Checking..." : "Apply"}
                        </button>
                      </div>
                      {couponResult?.valid && (
                        <div style={{ marginTop: "8px", padding: "8px 12px", background: "#dcfce7", borderRadius: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ fontSize: "12px", color: "#059669", fontWeight: 600 }}>
                            ✅ {couponResult.type === "percent" ? couponResult.value + "% off" : "₹" + couponResult.value + " off"} applied
                            {couponResult.plan && ` on ${couponResult.plan} plan`}
                          </span>
                          <button onClick={() => { setCouponResult(null); setCouponCode(""); }}
                            style={{ background: "none", border: "none", color: "#6b7280", fontSize: "11px", cursor: "pointer", fontWeight: 600 }}>Remove</button>
                        </div>
                      )}
                      <p style={{ margin: "6px 0 0", fontSize: "11px", color: "#9ca3af" }}>Select your plan below, then apply the coupon — the discount will reflect at checkout.</p>
                    </div>
                  )}

                  {!isPro && referralBonus && !couponResult?.valid && (
                    <div style={{ marginBottom: "16px", padding: "12px 14px", background: "linear-gradient(135deg,#f0fdf4,#ecfeff)", borderRadius: "10px", border: "1px solid #a7f3d0", display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ fontSize: "20px" }}>🎁</span>
                      <div>
                        <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#059669" }}>You were referred by a friend!</p>
                        <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#374151" }}>You get <strong>10% off</strong> your first plan — applied automatically at checkout.</p>
                      </div>
                    </div>
                  )}

                  <div className="billing-grid">
                    <div className="plan-card" style={{ border: !isPro ? "2px solid #059669" : "1px solid #e5e7eb" }}>
                      <p style={{ fontSize: "13px", fontWeight: 600, color: "#6b7280", margin: "0 0 6px" }}>Free</p>
                      <p style={{ fontSize: "28px", fontWeight: 700, color: "#111827", margin: "0 0 4px" }}>₹0<span style={{ fontSize: "13px", fontWeight: 400, color: "#9ca3af" }}>/mo</span></p>
                      <ul style={{ listStyle: "none", fontSize: "12px", color: "#6b7280", lineHeight: "1.9", padding: 0, margin: "10px 0" }}>
                        <li>✅ 3 ATS scans/month</li>
                        <li>✅ PDF report</li>
                        <li style={{ color: "#d1d5db" }}>✗ AI tools</li>
                      </ul>
                      <div style={{ padding: "8px", borderRadius: "8px", background: "#f9fafb", textAlign: "center", fontSize: "12px", color: "#6b7280", fontWeight: 600 }}>
                        {!isPro ? "Current Plan ✓" : "Not Active"}
                      </div>
                    </div>

                    <div className="plan-card" style={{ border: isPro && userPlan==="monthly" ? "2px solid #059669" : "1px solid #d1fae5" }}>
                      <p style={{ fontSize: "13px", fontWeight: 600, color: "#059669", margin: "0 0 6px" }}>Pro Monthly</p>
                      <p style={{ fontSize: "28px", fontWeight: 700, color: "#111827", margin: "0 0 2px" }}>₹299<span style={{ fontSize: "12px", fontWeight: 400, color: "#9ca3af" }}>/mo</span></p>
                      <p style={{ fontSize: "11px", color: "#9ca3af", margin: "0 0 10px" }}>₹9.96/day</p>
                      <ul style={{ listStyle: "none", fontSize: "12px", color: "#6b7280", lineHeight: "1.9", padding: 0, margin: "0 0 12px" }}>
                        <li>✅ Unlimited scans</li>
                        <li>✅ All AI tools</li>
                        <li>✅ Priority support</li>
                      </ul>
                      {!isPro ? (
                        <button onClick={() => handlePayment("monthly",29900)} disabled={paymentLoading} style={{ width:"100%", padding:"9px", borderRadius:"8px", fontSize:"13px", fontWeight:600, background:"#059669", color:"#fff", border:"none", cursor:"pointer" }}>
                          {paymentLoading&&selectedPlan==="monthly" ? "Processing..." : couponResult?.valid&&couponResult?.plan==="monthly" ? `Get Monthly — ₹${Math.round(couponResult.finalAmount/100)}` : "Get Monthly"}
                        </button>
                      ) : <div style={{ padding:"8px", borderRadius:"8px", background:"#f0fdf4", textAlign:"center", fontSize:"12px", color:"#059669", fontWeight:600 }}>{userPlan==="monthly"?"Active ✅":"Not Active"}</div>}
                    </div>

                    <div className="plan-card" style={{ background: "linear-gradient(135deg,#f0fdf4,#ecfeff)", border: "2px solid #06b6d4", position: "relative" }}>
                      <span style={{ position:"absolute", top:"-10px", left:"14px", background:"#06b6d4", color:"#fff", fontSize:"10px", fontWeight:700, padding:"3px 10px", borderRadius:"20px" }}>POPULAR</span>
                      <p style={{ fontSize:"13px", fontWeight:600, color:"#06b6d4", margin:"0 0 6px" }}>Pro Quarterly</p>
                      <p style={{ fontSize:"28px", fontWeight:700, color:"#111827", margin:"0 0 2px" }}>₹199<span style={{ fontSize:"12px", fontWeight:400, color:"#9ca3af" }}>/mo</span></p>
                      <p style={{ fontSize:"11px", color:"#06b6d4", margin:"0 0 10px" }}>₹597 / 3 months · Save 33%</p>
                      <ul style={{ listStyle:"none", fontSize:"12px", color:"#6b7280", lineHeight:"1.9", padding:0, margin:"0 0 12px" }}>
                        <li>✅ Everything in Monthly</li>
                        <li>✅ Early access features</li>
                        <li>✅ ₹6.63/day only!</li>
                      </ul>
                      {!isPro ? (
                        <button onClick={() => handlePayment("quarterly",59700)} disabled={paymentLoading} style={{ width:"100%", padding:"9px", borderRadius:"8px", fontSize:"13px", fontWeight:600, background:"#06b6d4", color:"#fff", border:"none", cursor:"pointer" }}>
                          {paymentLoading&&selectedPlan==="quarterly" ? "Processing..." : couponResult?.valid&&couponResult?.plan==="quarterly" ? `Get Quarterly — ₹${Math.round(couponResult.finalAmount/100)}` : "Get Quarterly — ₹597"}
                        </button>
                      ) : <div style={{ padding:"8px", borderRadius:"8px", background:"#ecfeff", textAlign:"center", fontSize:"12px", color:"#06b6d4", fontWeight:600 }}>{userPlan==="quarterly"?"Active ✅":"Not Active"}</div>}
                    </div>

                    <div className="plan-card" style={{ background:"linear-gradient(135deg,#f0fdf4,#fff7ed)", border:"2px solid #f97316", position:"relative" }}>
                      <span style={{ position:"absolute", top:"-10px", right:"14px", background:"#f97316", color:"#fff", fontSize:"10px", fontWeight:700, padding:"3px 10px", borderRadius:"20px" }}>BEST VALUE</span>
                      <p style={{ fontSize:"13px", fontWeight:600, color:"#f97316", margin:"0 0 6px" }}>Pro Annual</p>
                      <p style={{ fontSize:"28px", fontWeight:700, color:"#111827", margin:"0 0 2px" }}>₹149<span style={{ fontSize:"12px", fontWeight:400, color:"#9ca3af" }}>/mo</span></p>
                      <p style={{ fontSize:"11px", color:"#f97316", margin:"0 0 10px" }}>₹1,788/yr · Save 50% · ☕ ₹4.96/day</p>
                      <ul style={{ listStyle:"none", fontSize:"12px", color:"#6b7280", lineHeight:"1.9", padding:0, margin:"0 0 12px" }}>
                        <li>✅ Everything in Quarterly</li>
                        <li>✅ Resume templates ✅</li>
                        <li>✅ Dedicated support</li>
                      </ul>
                      {!isPro ? (
                        <button onClick={() => handlePayment("annual",178800)} disabled={paymentLoading} style={{ width:"100%", padding:"9px", borderRadius:"8px", fontSize:"13px", fontWeight:600, background:"#f97316", color:"#fff", border:"none", cursor:"pointer" }}>
                          {paymentLoading&&selectedPlan==="annual" ? "Processing..." : couponResult?.valid&&couponResult?.plan==="annual" ? `Get Annual — ₹${Math.round(couponResult.finalAmount/100)}/yr` : "Get Annual — ₹1,788/yr"}
                        </button>
                      ) : <div style={{ padding:"8px", borderRadius:"8px", background:"#fff7ed", textAlign:"center", fontSize:"12px", color:"#f97316", fontWeight:600 }}>{userPlan==="annual"?"Active ✅":"Not Active"}</div>}
                    </div>
                  </div>

                  {isPro && (
                    <div style={{ marginTop:"14px", padding:"12px 16px", borderRadius:"10px", background:"#f0fdf4", border:"1px solid #bbf7d0", color:"#059669", fontSize:"13px", fontWeight:500 }}>
                      ✅ Pro {userPlan==="quarterly"?"Quarterly":userPlan==="annual"?"Annual":"Monthly"} Plan active{proValidTill ? ` · Valid till ${proValidTill}` : ""}
                    </div>
                  )}
                </div>
              )}

              {tab === "help" && (
                <div className="card">
                  <p className="card-title">Help & Tutorials</p>
                  <div className="help-tabs">
                    {["dashboard","ats","resume","cover","linkedin","templates","jd"].map((t) => (
                      <button key={t} onClick={() => setHelpTab(t)}
                        style={{ padding:"7px 14px", borderRadius:"8px", fontSize:"12px", fontWeight:600, background:helpTab===t?"#059669":"#fff", color:helpTab===t?"#fff":"#374151", border:`1px solid ${helpTab===t?"#059669":"#e5e7eb"}`, cursor:"pointer" }}>
                        {t==="dashboard"?"My Dashboard":t==="ats"?"ATS":t==="jd"?"JD Analyzer":t==="templates"?"Resume Templates":t==="resume"?"AI Resume Writer":t==="cover"?"Cover Letter":t==="linkedin"?"LinkedIn":""}
                      </button>
                    ))}
                  </div>
                  {helpTab==="dashboard" && <HelpSteps title="My Dashboard" steps={["View your plan status — Free or Pro, with expiry date","Check your ATS scan usage for the current month","See your full scan history with past scores","Save up to 3 resume profiles on Free plan (unlimited on Pro)","Load a saved resume to quickly re-analyze with a new job description","Access your referral code to invite friends and earn bonus scans","Upgrade to Pro directly from the dashboard"]} tip="Go to My Dashboard tab from the sidebar to manage your account, plan, and saved resumes." />}
                  {helpTab==="ats" && <HelpSteps title="ATS Analyzer" steps={["Upload resume (PDF/DOCX/TXT/JPG) or paste text","Paste full job description","Click Analyze","Green 70%+ = Strong. Orange = Moderate. Red = Needs work","Add missing keywords to your resume","Download PDF report"]} tip="Tailor your resume for each job by naturally adding missing keywords." />}
                  {helpTab==="jd" && <HelpSteps title="JD Analyzer (Pro)" steps={["First upload your resume in the ATS Analyzer tab","Go to JD Analyzer tab","Paste the full job description of the role you want to apply for","Click Analyze Job Description","See your JD Match Score — how well your resume fits this specific role","Review Missing Keywords and add them naturally to your resume","Read Resume Tweaks and Section Feedback for targeted improvements","Check Skill Gaps to know what to learn or highlight","Download the full PDF report to keep as a reference"]} tip="Run JD Analyzer for every job you apply to — each JD is different and so are the keywords." />}
                  {helpTab==="templates" && <HelpSteps title="Resume Templates (Pro)" steps={["Upload your resume in the ATS Analyzer tab first","Click the Resume Templates tab — your resume is passed over automatically","Click Auto-Fill from Resume to let AI parse and pre-fill all fields","Review and edit each section — name, summary, experience, education, skills","Add or remove jobs as needed (up to 7 jobs supported)","Select a template: Sharp, Ivy, Slate, Ember, Clarity, or Royal","Check the Declaration checkbox if required","Click Download PDF to save your formatted resume"]} tip="The AI pre-fills your resume data but always review and adjust before downloading — especially bullet points and dates." />}
                  {helpTab==="resume" && <HelpSteps title="AI Resume Writer" steps={["Pick a weak bullet point from resume","Paste it in the text box","Click Improve Bullet","AI rewrites with measurable impact","Copy and replace in your resume","Repeat for all weak lines"]} tip="Include numbers and metrics for even better AI suggestions." />}
                  {helpTab==="cover" && <HelpSteps title="Cover Letter Writer" steps={["Enter job title","Enter company name","Click Generate","Review and customize","Add personal touches","Paste in job application"]} tip="Add 1-2 specific things you know about the company." />}
                  {helpTab==="linkedin" && <HelpSteps title="LinkedIn Optimizer" steps={["Enter your target job title","Click Generate","Copy headline to LinkedIn profile","Copy About section to summary","Update and wait for recruiters","Refresh every 3 months"]} tip="Use keywords that recruiters in your industry search for." />}
                </div>
              )}

              {tab === "dashboard" && (() => {
                const planLabel: Record<string, string> = { monthly: "Pro Monthly", quarterly: "Pro Quarterly", annual: "Pro Annual" };
                const planColor2: Record<string, string> = { monthly: "#059669", quarterly: "#06b6d4", annual: "#f97316" };
                const daysLeft = proExpiryDate ? Math.max(0, Math.ceil((new Date(proExpiryDate).getTime() - Date.now()) / 86400000)) : 0;
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {/* Welcome card */}
                    <div style={{ background: "linear-gradient(135deg, #059669 0%, #047857 100%)", borderRadius: "16px", padding: "24px", color: "#fff", display: "flex", alignItems: "center", gap: "16px" }}>
                      {user?.photoURL
                        ? <img src={user.photoURL} alt="avatar" style={{ width: "56px", height: "56px", borderRadius: "50%", border: "3px solid rgba(255,255,255,0.4)" }} />
                        : <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "24px", fontWeight: 700 }}>{(user?.displayName || user?.email || "U")[0].toUpperCase()}</div>
                      }
                      <div>
                        <p style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>{user?.displayName || "Welcome!"}</p>
                        <p style={{ margin: "2px 0 0", fontSize: "13px", opacity: 0.85 }}>{user?.email}</p>
                        {memberSince && <p style={{ margin: "4px 0 0", fontSize: "11px", opacity: 0.7 }}>Member since {memberSince}</p>}
                      </div>
                    </div>

                    {/* Plan status */}
                    <div style={{ background: "#fff", borderRadius: "14px", border: "1px solid #d1fae5", padding: "20px" }}>
                      <p style={{ margin: "0 0 14px", fontSize: "13px", fontWeight: 700, color: "#111827" }}>Plan Status</p>
                      {isPro ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
                          <span style={{ background: planColor2[userPlan] || "#059669", color: "#fff", borderRadius: "20px", padding: "5px 14px", fontSize: "12px", fontWeight: 700 }}>
                            ✨ {planLabel[userPlan] || "Pro"}
                          </span>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            {proSince && <span style={{ fontSize: "11px", color: "#6b7280" }}>Active since: <strong style={{ color: "#111827" }}>{proSince}</strong></span>}
                            {proValidTill && <span style={{ fontSize: "11px", color: daysLeft <= 7 ? "#dc2626" : "#6b7280" }}>Expires: <strong style={{ color: daysLeft <= 7 ? "#dc2626" : "#111827" }}>{proValidTill}</strong> ({daysLeft} days left)</span>}
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                          <span style={{ background: "#f3f4f6", color: "#374151", borderRadius: "20px", padding: "5px 14px", fontSize: "12px", fontWeight: 700 }}>Free Plan</span>
                          <button onClick={() => switchTab("billing")} style={{ background: "#f97316", color: "#fff", border: "none", borderRadius: "8px", padding: "7px 16px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>Upgrade to Pro →</button>
                        </div>
                      )}
                    </div>

                    {/* Usage stats */}
                    <div style={{ background: "#fff", borderRadius: "14px", border: "1px solid #d1fae5", padding: "20px" }}>
                      <p style={{ margin: "0 0 14px", fontSize: "13px", fontWeight: 700, color: "#111827" }}>Usage This Month</p>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                        {/* ATS scans */}
                        <div style={{ background: "#f0fdf4", borderRadius: "10px", padding: "14px" }}>
                          <p style={{ margin: "0 0 4px", fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>ATS SCANS</p>
                          <p style={{ margin: "0 0 8px", fontSize: "28px", fontWeight: 800, color: "#059669" }}>{scansUsed}<span style={{ fontSize: "13px", fontWeight: 500, color: "#9ca3af" }}>{isPro ? "" : `/${scanLimit}`}</span></p>
                          {!isPro && (
                            <div style={{ background: "#d1fae5", borderRadius: "4px", height: "6px", overflow: "hidden" }}>
                              <div style={{ background: scansUsed >= scanLimit ? "#dc2626" : "#059669", height: "100%", width: `${Math.min(100, (scansUsed / scanLimit) * 100)}%`, borderRadius: "4px", transition: "width 0.3s" }} />
                            </div>
                          )}
                          {isPro && <p style={{ margin: 0, fontSize: "10px", color: "#059669" }}>Unlimited</p>}
                        </div>
                        {/* JD analyses */}
                        <div style={{ background: "#f0fdf4", borderRadius: "10px", padding: "14px" }}>
                          <p style={{ margin: "0 0 4px", fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>JD ANALYSES</p>
                          <p style={{ margin: "0 0 4px", fontSize: "28px", fontWeight: 800, color: "#059669" }}>{jdAnalysesUsed}</p>
                          <p style={{ margin: 0, fontSize: "10px", color: "#6b7280" }}>Total all time</p>
                        </div>
                      </div>
                      {/* Reports count */}
                      <div style={{ marginTop: "12px", background: "#f0fdf4", borderRadius: "10px", padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div>
                          <p style={{ margin: "0 0 2px", fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>ATS REPORTS SAVED</p>
                          <p style={{ margin: 0, fontSize: "22px", fontWeight: 800, color: "#059669" }}>{history.length}</p>
                        </div>
                        <button onClick={() => switchTab("ats")} style={{ background: "#059669", color: "#fff", border: "none", borderRadius: "8px", padding: "7px 14px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}>Run New Scan →</button>
                      </div>
                    </div>

                    {/* Recent reports */}
                    {history.length > 0 && (
                      <div style={{ background: "#fff", borderRadius: "14px", border: "1px solid #d1fae5", padding: "20px" }}>
                        <p style={{ margin: "0 0 14px", fontSize: "13px", fontWeight: 700, color: "#111827" }}>Recent ATS Reports</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                          {history.slice(0, 5).map((h: any) => {
                            const s = Number(h.score || 0);
                            const c = s >= 70 ? "#059669" : s >= 40 ? "#f97316" : "#dc2626";
                            const bg = s >= 70 ? "#f0fdf4" : s >= 40 ? "#fff7ed" : "#fff1f2";
                            const date = h.createdAt?.seconds ? new Date(h.createdAt.seconds * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
                            return (
                              <div key={h.id} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", background: bg, borderRadius: "8px" }}>
                                <div style={{ minWidth: "40px", height: "40px", borderRadius: "50%", background: c, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: 800 }}>{s}%</div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <p style={{ margin: 0, fontSize: "12px", fontWeight: 600, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{h.job?.slice(0, 60) || "ATS Scan"}</p>
                                  {date && <p style={{ margin: "2px 0 0", fontSize: "10px", color: "#9ca3af" }}>{date}</p>}
                                </div>
                                <button onClick={() => switchTab("ats")} style={{ background: "none", border: `1px solid ${c}`, color: c, borderRadius: "6px", padding: "4px 10px", fontSize: "10px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>View</button>
                              </div>
                            );
                          })}
                        </div>
                        {history.length > 5 && (
                          <button onClick={() => switchTab("ats")} style={{ marginTop: "10px", width: "100%", background: "none", border: "1px solid #d1fae5", borderRadius: "8px", padding: "8px", fontSize: "12px", color: "#059669", fontWeight: 600, cursor: "pointer" }}>
                            View all {history.length} reports →
                          </button>
                        )}
                      </div>
                    )}
                    {/* Saved Resume Profiles */}
                    <div style={{ background: "#fff", borderRadius: "14px", border: "1px solid #d1fae5", padding: "20px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                        <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#111827" }}>📂 Saved Resume Profiles</p>
                        <span style={{ fontSize: "11px", color: "#9ca3af" }}>{isPro ? "Unlimited" : `${savedResumes.length}/3 free`}</span>
                      </div>
                      <p style={{ margin: "0 0 14px", fontSize: "12px", color: "#6b7280" }}>Save different versions of your resume and switch between them without re-uploading.</p>
                      {resume.trim() && (
                        <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
                          <input value={saveResumeName} onChange={e => setSaveResumeName(e.target.value)} placeholder="Profile name (e.g. Marketing Role)" style={{ ...inp, flex: 1, padding: "9px 12px", fontSize: "13px" }} />
                          <button onClick={saveCurrentResume} disabled={savingResume} style={{ background: "#059669", color: "#fff", border: "none", borderRadius: "8px", padding: "9px 16px", fontSize: "12px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                            {savingResume ? "Saving…" : "Save Current"}
                          </button>
                        </div>
                      )}
                      {!resume.trim() && (
                        <div style={{ padding: "10px 14px", borderRadius: "8px", background: "#f9fafb", border: "1px dashed #e5e7eb", marginBottom: "14px", textAlign: "center" }}>
                          <p style={{ margin: 0, fontSize: "12px", color: "#9ca3af" }}>Upload a resume in the ATS tab to save it here</p>
                        </div>
                      )}
                      {savedResumes.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                          {savedResumes.map((r: any) => (
                            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", background: "#f9fafb", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
                              <span style={{ fontSize: "18px" }}>📄</span>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#111827", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</p>
                                <p style={{ margin: "2px 0 0", fontSize: "10px", color: "#9ca3af" }}>{r.createdAt?.seconds ? new Date(r.createdAt.seconds * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : ""}</p>
                              </div>
                              <button onClick={() => { setResume(r.content); sessionStorage.setItem("ncl_resume_text", r.content); switchTab("ats"); showToast(`"${r.name}" loaded!`); }} style={{ background: "#059669", color: "#fff", border: "none", borderRadius: "6px", padding: "5px 12px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}>Load</button>
                              <button onClick={() => deleteSavedResume(r.id)} style={{ background: "none", border: "1px solid #fecaca", color: "#dc2626", borderRadius: "6px", padding: "5px 10px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}>✕</button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: "12px", color: "#9ca3af", textAlign: "center" }}>No saved profiles yet</p>
                      )}
                    </div>

                    {/* Referral card */}
                    {referralCode && (
                      <div style={{ background: "#fff", borderRadius: "14px", border: "1px solid #d1fae5", padding: "20px" }}>
                        <p style={{ margin: "0 0 4px", fontSize: "13px", fontWeight: 700, color: "#111827" }}>🔗 Refer & Earn</p>
                        <p style={{ margin: "0 0 14px", fontSize: "12px", color: "#6b7280" }}>Share your link. When someone signs up and subscribes, you get <strong>30 days free Pro</strong>. They get <strong>10% off</strong> their first plan.</p>

                        {/* Stats */}
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "14px" }}>
                          <div style={{ background: "#f0fdf4", borderRadius: "10px", padding: "12px", textAlign: "center" }}>
                            <p style={{ margin: "0 0 2px", fontSize: "22px", fontWeight: 800, color: "#059669" }}>{referralCount}</p>
                            <p style={{ margin: 0, fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>SIGNED UP</p>
                          </div>
                          <div style={{ background: "#f0fdf4", borderRadius: "10px", padding: "12px", textAlign: "center" }}>
                            <p style={{ margin: "0 0 2px", fontSize: "22px", fontWeight: 800, color: "#059669" }}>{referralConverted}</p>
                            <p style={{ margin: 0, fontSize: "11px", color: "#6b7280", fontWeight: 600 }}>CONVERTED</p>
                          </div>
                        </div>

                        {/* Link + copy */}
                        <p style={{ margin: "0 0 6px", fontSize: "11px", fontWeight: 700, color: "#374151" }}>YOUR REFERRAL LINK</p>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          <div style={{ flex: 1, background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: "8px", padding: "8px 12px", fontSize: "12px", color: "#374151", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {`https://upgradeyourresume.com/?ref=${referralCode}`}
                          </div>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(`https://upgradeyourresume.com/?ref=${referralCode}`);
                              showToast("✅ Referral link copied!");
                            }}
                            style={{ padding: "8px 14px", borderRadius: "8px", background: "#059669", color: "#fff", border: "none", fontSize: "12px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
                            Copy Link
                          </button>
                        </div>
                        <p style={{ margin: "8px 0 0", fontSize: "11px", color: "#9ca3af" }}>Your code: <strong style={{ color: "#059669", letterSpacing: "0.1em" }}>{referralCode}</strong></p>
                      </div>
                    )}
                  </div>
                );
              })()}

            </section>
          </div>
        </div>
      </div>
    <AppFooter />
    </>
  );
}

function KwBox({ title, data, color, tagBg, tagColor, isList }: any) {
  return (
    <div style={{ background:"rgba(255,255,255,0.8)", borderRadius:"10px", border:"1px solid #e5e7eb", padding:"12px" }}>
      <p style={{ fontSize:"11px", fontWeight:600, color, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:"8px", margin:"0 0 8px" }}>{title}</p>
      {data.length === 0 ? (
        <p style={{ fontSize:"12px", color:"#9ca3af", margin:0 }}>None</p>
      ) : isList ? (
        <ul style={{ listStyle:"none", fontSize:"12px", color:"#374151", lineHeight:"1.7", padding:0, margin:0 }}>
          {data.map((s: string, i: number) => <li key={i}><span style={{ color, fontWeight:600 }}>{i+1}.</span> {s}</li>)}
        </ul>
      ) : (
        <div style={{ display:"flex", flexWrap:"wrap", gap:"5px" }}>
          {data.map((kw: string, i: number) => (
            <span key={i} style={{ fontSize:"11px", padding:"3px 9px", borderRadius:"20px", background:tagBg, color:tagColor, fontWeight:500 }}>{kw}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function HelpSteps({ title, steps, tip }: any) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:"10px" }}>
      <h3 style={{ fontSize:"15px", fontWeight:600, color:"#059669", margin:"0 0 4px" }}>{title} — How to use</h3>
      {steps.map((s: string, i: number) => (
        <div key={i} style={{ display:"flex", gap:"10px", alignItems:"flex-start", background:"rgba(255,255,255,0.8)", borderRadius:"10px", border:"1px solid #e5e7eb", padding:"10px 12px" }}>
          <div style={{ width:"26px", height:"26px", borderRadius:"50%", background:"#059669", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"12px", fontWeight:700, flexShrink:0 }}>{i+1}</div>
          <p style={{ fontSize:"13px", color:"#374151", lineHeight:"1.6", margin:0 }}>{s}</p>
        </div>
      ))}
      <div style={{ padding:"12px 14px", borderRadius:"10px", background:"#fff7ed", border:"1px solid #fed7aa", color:"#c2410c", fontSize:"13px", fontWeight:500 }}>
        💡 {tip}
      </div>
    </div>
  );
}
function AppFooter() {
  return (
    <footer style={{ textAlign:"center", padding:"20px 16px", borderTop:"1px solid #e5e7eb", background:"#f9fafb", fontSize:"12px", color:"#9ca3af", marginTop:"auto" }}>
      <div style={{ marginBottom:"8px" }}>
        <a href="/blog" style={{ color:"#059669", textDecoration:"none", margin:"0 10px" }}>Blog</a>
        <a href="/terms.html" target="_blank" style={{ color:"#059669", textDecoration:"none", margin:"0 10px" }}>Terms & Conditions</a>
        <a href="/privacy.html" target="_blank" style={{ color:"#059669", textDecoration:"none", margin:"0 10px" }}>Privacy Policy</a>
        <a href="/refund.html" target="_blank" style={{ color:"#059669", textDecoration:"none", margin:"0 10px" }}>Refund Policy</a>
      </div>
      <p>© 2026 Upgrade Your Resume. All rights reserved.</p>
    </footer>
  );
}