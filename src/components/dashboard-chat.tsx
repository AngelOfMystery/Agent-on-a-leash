"use client";

import { useState, type FormEvent } from "react";

type Message = { role: "user" | "assistant"; content: string };

/** Ask the assistant about the inbox. Advisory only: it never likes or replies. */
export function DashboardChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    try {
      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12) }),
      });
      const data = (await response.json()) as { reply?: string; error?: string };
      setMessages([...next, { role: "assistant", content: data.reply ?? data.error ?? "No answer." }]);
    } catch {
      setMessages([...next, { role: "assistant", content: "Network hiccup — try again." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Assistant</p>
          <h2 className="mt-1 font-display text-xl">Ask about your reviews</h2>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={() => setMessages([])} disabled={busy} className="rounded-lg border border-line px-3 py-1 text-[12px] font-semibold text-muted hover:border-line-strong hover:text-ink disabled:opacity-40">
            Clear
          </button>
        )}
      </div>
      {messages.length > 0 && (
        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto rounded-xl bg-paper p-3">
          {messages.map((m, i) => (
            <p key={i} className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3 py-2 text-[13px] leading-relaxed ${m.role === "user" ? "ml-auto bg-moss text-white" : "bg-card text-ink"}`}>
              {m.content}
            </p>
          ))}
          {busy && <p className="text-xs text-muted">Thinking…</p>}
        </div>
      )}
      <form onSubmit={send} className="mt-3 flex items-end gap-2">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. What are customers unhappy about this week?" className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-shell px-3 text-[13px] outline-none focus:border-moss/40" />
        <button type="submit" disabled={busy || !draft.trim()} className="h-10 rounded-xl bg-moss px-4 text-[13px] font-semibold text-white disabled:opacity-40">
          Ask
        </button>
      </form>
    </section>
  );
}
