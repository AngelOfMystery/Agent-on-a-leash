"use client";

import { useState, type FormEvent } from "react";
import { SOURCES, type SourceId } from "@/lib/sources";

const HINT = { review: "Write a review", comment: "Comment on the clinic's latest post", message: "Send a private message" } as const;

/** The audience's form on /send. Posts to the public endpoint; the agent handles it like any synced item. */
export function SendForm() {
  const [source, setSource] = useState<SourceId>(SOURCES[0].id);
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const kind = SOURCES.find((s) => s.id === source)!.kind;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/public/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, author, text, rating: kind === "review" ? rating : undefined }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) {
        setText("");
        setStatus({ ok: true, text: "Sent! The clinic's agent will read it shortly." });
      } else setStatus({ ok: false, text: data.error ?? "Something went wrong." });
    } catch {
      setStatus({ ok: false, text: "Network hiccup. Try again." });
    }
    setBusy(false);
  }

  const field = "w-full rounded-xl border border-line bg-shell px-3 py-2 text-[14px] outline-none focus:border-moss/40";
  return (
    <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-line bg-card p-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Platform</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SOURCES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSource(s.id)}
              aria-pressed={source === s.id}
              className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
                source === s.id ? "border-moss bg-moss text-shell" : "border-line bg-card text-ink hover:border-line-strong"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">{HINT[kind]}</p>
      </div>

      {kind === "review" && (
        <div className="flex gap-1" role="radiogroup" aria-label="Stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className={`text-2xl ${n <= rating ? "text-honey" : "text-line-strong"}`}>
              ★
            </button>
          ))}
        </div>
      )}

      <input required value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Your name" maxLength={60} className={field} />
      <textarea required value={text} onChange={(e) => setText(e.target.value)} placeholder="Your message" maxLength={2000} rows={4} className={`${field} resize-y`} />

      {status && <p className={`text-[13px] ${status.ok ? "text-moss" : "text-clay"}`}>{status.text}</p>}
      <button type="submit" disabled={busy || !author.trim() || !text.trim()} className="h-10 rounded-full bg-moss px-5 text-[14px] font-semibold text-shell disabled:opacity-50">
        {busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
