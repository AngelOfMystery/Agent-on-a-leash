"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/components/inbox";
import { useToast } from "@/components/toast";
import { RULE_LABEL } from "@/lib/rules";

const POST_MAX = 600; // keep in step with src/lib/marketing.ts

function useAct() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function act(url: string, body: unknown, done: string) {
    setBusy(true);
    const error = await post(url, body);
    setBusy(false);
    toast(error ?? done, error ? "error" : "success");
    if (!error) router.refresh();
    return !error;
  }
  return { busy, act };
}

type Draft = { id: number; channel: string; idea: string | null; body: string; reason: string; rule: string; status: string; failed: boolean };

/** One open item: a draft to publish / edit / dismiss, or a request the agent is still writing. */
export function DraftCard({ d, label }: { d: Draft; label: string }) {
  const { busy, act } = useAct();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(d.body);
  const button = "h-7 rounded-full px-3 text-[12px] font-semibold disabled:opacity-50";
  const dismiss = (done: string) => void act(`/api/marketing/${d.id}`, { publish: false }, done);

  return (
    <li className="border-t border-line py-3 first:border-t-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide">
        <span className="text-moss">{label}</span>
        {d.status === "pending" && <span className="font-normal normal-case tracking-normal text-muted"> — {RULE_LABEL[d.rule] ?? d.rule}</span>}
      </p>
      {d.idea && <p className="mt-0.5 text-[11.5px] text-muted">You asked: {d.idea}</p>}
      {d.status === "requested" ? (
        <div className="mt-1.5 flex items-center gap-2">
          <p className={`text-[12.5px] ${d.failed ? "text-amber-900" : "text-muted"}`}>
            {d.failed ? "The assistant could not write this one. Try asking in other words." : "✍️ The assistant is writing it…"}
          </p>
          <button type="button" disabled={busy} onClick={() => dismiss("Request withdrawn.")} className={`${button} ml-auto text-muted hover:bg-paper hover:text-ink`}>Withdraw</button>
        </div>
      ) : (
        <>
          {editing ? (
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={POST_MAX} rows={4} className="mt-1.5 w-full rounded-lg border border-line bg-shell p-2 text-[13.5px] focus:border-moss/40 focus:outline-none" />
          ) : (
            <p className="mt-1.5 whitespace-pre-line text-[14px] leading-relaxed text-ink">{d.body}</p>
          )}
          {d.reason && <p className="mt-1 text-[11.5px] italic text-muted">Why: {d.reason}</p>}
          <div className="mt-2 flex gap-1.5">
            <button type="button" disabled={busy || (editing && !text.trim())} onClick={() => void act(`/api/marketing/${d.id}`, { publish: true, body: editing ? text : undefined }, "Published.")} className={`${button} bg-moss text-shell`}>✓ Publish</button>
            <button type="button" disabled={busy} onClick={() => setEditing((v) => !v)} className={`${button} border border-line font-normal hover:bg-paper`}>{editing ? "Cancel edit" : "Edit"}</button>
            <button type="button" disabled={busy} onClick={() => dismiss("Draft dismissed.")} className={`${button} font-normal text-muted hover:bg-paper hover:text-ink`}>Dismiss</button>
          </div>
        </>
      )}
    </li>
  );
}

/** Ask the marketing agent for a post about something specific. */
export function RequestForm({ channels }: { channels: { id: string; label: string }[] }) {
  const { busy, act } = useAct();
  const [channel, setChannel] = useState(channels[0]?.id ?? "");
  const [idea, setIdea] = useState("");
  const field = "h-9 rounded-xl border border-line bg-shell px-3 text-[13px] outline-none focus:border-moss/40";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await act("/api/marketing", { channel, idea }, "Asked. The draft appears here within a minute.")) setIdea("");
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
      <select value={channel} onChange={(e) => setChannel(e.target.value)} className={field}>
        {channels.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <input required value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={300} placeholder="What should it be about? e.g. free times this Thursday evening" className={`${field} min-w-0 flex-1`} />
      <button type="submit" disabled={busy || !idea.trim()} className="h-9 rounded-full bg-moss px-4 text-[13px] font-semibold text-shell disabled:opacity-50">Ask for a draft</button>
    </form>
  );
}
