"use client";
// Chat C1 (6 Dec 2026): floating "Chat with us" widget on every page.
import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const KEY = "uyr_chat_v1";
const HELLO: Msg = {
  role: "assistant",
  content: "Hi! 👋 Main Aarya hoon. Resume, ATS score ya hamare tools ke baare me kuch bhi puchhiye.",
};
const SUGGEST = ["ATS score kaise check karun?", "Pro plan me kya milta hai?", "Fresher resume tips"];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const s = sessionStorage.getItem(KEY);
      if (s) setMsgs(JSON.parse(s));
    } catch {}
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-30))); } catch {}
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, open]);

  async function send(q: string) {
    const t = q.trim().slice(0, 600);
    if (!t || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: t }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.filter((m) => m !== HELLO).slice(-10) }),
      });
      const d = await r.json();
      setMsgs([...next, { role: "assistant", content: d.reply || "Sorry, kuch gadbad ho gayi. Dobara try karein." }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "Network problem. Dobara try karein." }]);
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
          className="fixed bottom-0 right-0 z-50 flex h-[100dvh] w-full flex-col bg-white shadow-2xl sm:bottom-5 sm:right-5 sm:h-[560px] sm:w-[380px] sm:rounded-2xl"
        >
          <div className="flex items-center justify-between rounded-t-2xl bg-indigo-600 px-4 py-3 text-white">
            <div>
              <p className="font-bold leading-tight">Aarya · Upgrade Your Resume</p>
              <p className="text-xs opacity-90">AI assistant · usually instant</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="h-10 w-10 rounded-full text-2xl leading-none hover:bg-white/20">×</button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-[15px]">
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className={"max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 " + (m.role === "user" ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-900")}>
                  {m.content}
                </div>
              </div>
            ))}
            {busy && <div className="text-sm text-gray-500">Aarya likh rahi hai…</div>}
            {msgs.length === 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGEST.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-full border border-indigo-200 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50">{s}</button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); send(text); }}
            className="flex gap-2 border-t p-3"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={600}
              placeholder="Apna sawal likhiye…"
              aria-label="Your message"
              className="min-h-[44px] flex-1 rounded-xl border px-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button type="submit" disabled={busy || !text.trim()} className="min-h-[44px] rounded-xl bg-indigo-600 px-4 font-semibold text-white disabled:opacity-50">Send</button>
          </form>
          <p className="px-3 pb-2 text-center text-[11px] text-gray-400">AI answers can be wrong. Don&apos;t share passwords or payment details.</p>
        </div>
      )}
    </>
  );
}
