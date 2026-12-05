"use client";
// Chat C1 (6 Dec 2026): floating "Chat with us" widget on every page.
// Default language English; the user can switch to Hinglish or Hindi (remembered in localStorage).
import { useEffect, useRef, useState } from "react";

type Lang = "en" | "hinglish" | "hi";
type Msg = { role: "user" | "assistant"; content: string; intro?: boolean };
const KEY = "uyr_chat_v2";
const LANG_KEY = "uyr_chat_lang";

const UI: Record<Lang, { hello: string; sugg: string[]; ph: string; send: string; typing: string; note: string; err: string }> = {
  en: {
    hello: "Hi! 👋 I'm Aarya. Ask me anything about resumes, your ATS score or our tools.",
    sugg: ["How do I check my ATS score?", "What do I get with Pro?", "Resume tips for freshers"],
    ph: "Type your question…", send: "Send", typing: "Aarya is typing…",
    note: "AI answers can be wrong. Don't share passwords or payment details.",
    err: "Sorry, something went wrong. Please try again.",
  },
  hinglish: {
    hello: "Hi! 👋 Main Aarya hoon. Resume, ATS score ya hamare tools ke baare me kuch bhi puchhiye.",
    sugg: ["ATS score kaise check karun?", "Pro plan me kya milta hai?", "Fresher resume tips"],
    ph: "Apna sawal likhiye…", send: "Send", typing: "Aarya likh rahi hai…",
    note: "AI ke jawab galat ho sakte hain. Password ya payment details share na karein.",
    err: "Sorry, kuch gadbad ho gayi. Dobara try karein.",
  },
  hi: {
    hello: "नमस्ते! 👋 मैं आर्या हूँ। रिज़्यूमे, ATS स्कोर या हमारे टूल्स के बारे में कुछ भी पूछिए।",
    sugg: ["ATS स्कोर कैसे चेक करूँ?", "Pro प्लान में क्या मिलता है?", "फ्रेशर रिज़्यूमे टिप्स"],
    ph: "अपना सवाल लिखिए…", send: "भेजें", typing: "आर्या लिख रही है…",
    note: "AI के जवाब गलत हो सकते हैं। पासवर्ड या पेमेंट डिटेल्स शेयर न करें।",
    err: "माफ़ कीजिए, कुछ गड़बड़ हो गई। दोबारा कोशिश करें।",
  },
};
const LABEL: Record<Lang, string> = { en: "English", hinglish: "Hinglish", hi: "हिंदी" };

// Turn site URLs in replies into clickable links (text only, no HTML injection)
function linkify(s: string) {
  return s.split(/(https:\/\/upgradeyourresume\.com\S*)/g).map((p, i) =>
    /^https:\/\/upgradeyourresume\.com/.test(p)
      ? <a key={i} href={p.replace(/[).,]+$/, "")} className="font-semibold underline">{p.includes("tab=billing") ? "View plans & pay →" : p}</a>
      : p
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: UI.en.hello, intro: true }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const t = UI[lang];

  useEffect(() => {
    try {
      const l = localStorage.getItem(LANG_KEY) as Lang | null;
      const s = sessionStorage.getItem(KEY);
      if (s) setMsgs(JSON.parse(s));
      if (l && UI[l]) {
        setLang(l);
        if (!s) setMsgs([{ role: "assistant", content: UI[l].hello, intro: true }]);
      }
    } catch {}
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30))); } catch {}
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, open]);

  function changeLang(l: Lang) {
    setLang(l);
    try { localStorage.setItem(LANG_KEY, l); } catch {}
    // Swap the greeting if the chat hasn't started yet
    setMsgs((m) => (m.length === 1 && m[0].intro ? [{ role: "assistant", content: UI[l].hello, intro: true }] : m));
  }

  async function send(q: string) {
    const tx = q.trim().slice(0, 600);
    if (!tx || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: tx }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          messages: next.filter((m) => !m.intro).slice(-10).map(({ role, content }) => ({ role, content })),
        }),
      });
      const d = await r.json();
      setMsgs([...next, { role: "assistant", content: d.reply || t.err }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: t.err }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Chat with us"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-3 text-white shadow-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300"
        >
          <span aria-hidden>💬</span> <span className="font-semibold">Chat with us</span>
        </button>
      )}
      {open && (
        <div
          role="dialog"
          aria-label="Chat with Upgrade Your Resume"
          className="fixed bottom-0 right-0 z-[9999] box-border flex h-[100dvh] w-full flex-col overflow-hidden border-4 border-indigo-600 bg-white shadow-2xl sm:bottom-4 sm:right-4 sm:h-[min(560px,calc(100dvh-2rem))] sm:w-[min(380px,calc(100vw-2rem))] sm:rounded-2xl"
          style={{ boxSizing: "border-box" }}
        >
          <div className="shrink-0 bg-indigo-600 px-4 py-3 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold leading-tight">Aarya · Upgrade Your Resume</p>
                <p className="text-xs opacity-90">AI assistant · usually instant</p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close chat" className="h-10 w-10 rounded-full text-2xl leading-none hover:bg-white/20">×</button>
            </div>
            <div className="mt-2 flex gap-1" role="group" aria-label="Chat language">
              {(Object.keys(LABEL) as Lang[]).map((l) => (
                <button
                  key={l}
                  onClick={() => changeLang(l)}
                  aria-pressed={lang === l}
                  className={"rounded-full px-3 py-1 text-xs font-semibold " + (lang === l ? "bg-white text-indigo-700" : "bg-white/15 text-white hover:bg-white/25")}
                >
                  {LABEL[l]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-[15px]">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={"max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 " + (m.role === "user" ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-900")}>
                  {linkify(m.content)}
                </div>
              </div>
            ))}
            {busy && <div className="text-sm text-gray-500">{t.typing}</div>}
            {msgs.length === 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {t.sugg.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-full border border-indigo-200 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50">{s}</button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex gap-2 border-t p-3">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={600}
              placeholder={t.ph}
              aria-label="Your message"
              className="min-h-[44px] flex-1 rounded-xl border px-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button type="submit" disabled={busy || !text.trim()} className="min-h-[44px] rounded-xl bg-indigo-600 px-4 font-semibold text-white disabled:opacity-50">{t.send}</button>
          </form>
          <p className="px-3 pb-2 text-center text-[11px] text-gray-400">{t.note}</p>
        </div>
      )}
    </>
  );
}
