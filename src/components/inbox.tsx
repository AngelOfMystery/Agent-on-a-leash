"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { useToast } from "@/components/toast";
import { formatExact, formatRelative } from "@/lib/format";
import { RULE_LABEL } from "@/lib/rules";
import { sourceLabel } from "@/lib/sources";
import { REPLY_MAX, type Interaction, type InteractionState, type Suggestion } from "@/lib/types";

const STATE: Record<InteractionState, { label: string; className: string }> = {
  "needs-you": { label: "Needs you", className: "bg-amber-100 text-amber-800" },
  new: { label: "Agent reading", className: "bg-paper text-muted" },
  handled: { label: "Handled", className: "bg-emerald-100 text-emerald-800" },
  spam: { label: "Spam", className: "bg-red-100 text-red-800" },
};

export async function post(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (response.ok) return null;
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return data.error ?? "Something went wrong.";
}

export function InboxList({ items, showSource }: { items: Interaction[]; showSource: boolean }) {
  if (!items.length) {
    return <p className="py-16 text-center text-sm text-muted">Nothing here. New comments show up within 15 seconds.</p>;
  }
  return (
    <ul className="mt-4 space-y-3">
      {items.map((item) => (
        <InteractionCard key={item.id} item={item} showSource={showSource} />
      ))}
    </ul>
  );
}

function InteractionCard({ item, showSource }: { item: Interaction; showSource: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const state = STATE[item.state];

  async function act(url: string, body: unknown, done: string) {
    setBusy(true);
    const error = await post(url, body);
    setBusy(false);
    toast(error ?? done, error ? "error" : "success");
    if (!error) router.refresh();
    return !error;
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    if (await act(`/api/interactions/${item.id}`, { action: "reply", body: draft.trim() }, "Reply sent.")) {
      setDraft("");
      setReplying(false);
    }
  }

  return (
    <li className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-start gap-3">
        <Avatar user={item.author} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13.5px] font-semibold text-ink">{item.author.name}</span>
            {item.rating !== null && (
              <span className="text-[13px] leading-none tracking-tight text-honey" title={`${item.rating} of 5 stars`} aria-label={`${item.rating} of 5 stars`}>
                {"★".repeat(item.rating)}<span className="text-line-strong">{"★".repeat(5 - item.rating)}</span>
              </span>
            )}
            {showSource && <span className="rounded-md bg-paper px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-soft">{sourceLabel(item.source)}</span>}
            <time dateTime={item.createdAt} title={formatExact(item.createdAt)} suppressHydrationWarning className="text-[11.5px] text-muted">
              {formatRelative(item.createdAt)}
            </time>
            <span className={`ml-auto rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase ${state.className}`}>{state.label}</span>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-[14px] leading-relaxed text-ink">{item.body}</p>
          <p className="mt-1 truncate text-[11.5px] text-muted">{item.kind === "message" ? "Private message" : item.kind === "review" ? `Review on your ${sourceLabel(item.source).replace(/ reviews?$/i, "")} profile` : `On: ${item.post.body.split("\n")[0]}`}</p>

          {item.answers.map((a) => (
            <div key={a.id} className="mt-2 border-l-2 border-moss/30 pl-3">
              <p className="text-[11px] font-semibold text-moss">You replied · {formatRelative(a.createdAt)}</p>
              <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">{a.body}</p>
            </div>
          ))}

          {item.suggestions.map((s) => (
            <SuggestionCard key={s.id} suggestion={s} disabled={busy} onDecide={(confirm, body) => act(`/api/suggestions/${s.id}`, { confirm, body }, confirm ? (s.action === "book" ? "Booking confirmed." : "Done, sent as the business.") : "Suggestion dismissed.")} />
          ))}
          {item.state === "needs-you" && !item.suggestions.some((s) => s.status === "pending") && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">
              The assistant has no suggestion for this one. Reply yourself if it needs an answer.
            </p>
          )}

          <div className="mt-3 flex items-center gap-1.5">
            {item.kind !== "message" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void act(`/api/interactions/${item.id}`, { action: item.liked ? "unlike" : "like" }, item.liked ? "Like removed." : "Liked.")}
                className={`h-7 rounded-full border px-3 text-[12px] font-semibold disabled:opacity-50 ${item.liked ? "border-rose/30 bg-rose/10 text-rose" : "border-line text-ink-soft hover:bg-paper"}`}
              >
                {item.liked ? "♥ Liked" : "♡ Like"}
              </button>
            )}
            <button type="button" onClick={() => setReplying((v) => !v)} className="h-7 rounded-full border border-line px-3 text-[12px] font-semibold text-ink-soft hover:bg-paper">
              Reply
            </button>
          </div>
          {replying && (
            <form onSubmit={sendReply} className="mt-2 flex items-end gap-2">
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={REPLY_MAX} rows={2} autoFocus placeholder={item.kind === "message" ? "Write a message as the business…" : "Write a reply as the business…"} className="min-w-0 flex-1 rounded-xl border border-line bg-shell px-3 py-2 text-[13px] outline-none focus:border-moss/40" />
              <button type="submit" disabled={busy || !draft.trim()} className="h-8 rounded-full bg-moss px-3.5 text-[12px] font-semibold text-shell disabled:opacity-50">
                Send
              </button>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

function SuggestionCard({ suggestion, disabled, onDecide }: { suggestion: Suggestion; disabled: boolean; onDecide: (confirm: boolean, body?: string) => Promise<boolean> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(suggestion.body);
  const rule = RULE_LABEL[suggestion.rule] ?? suggestion.rule;
  const what = suggestion.action === "book" ? "booking" : suggestion.action;

  if (suggestion.status === "dismissed") return <p className="mt-2 text-[11px] text-muted">🤖 Suggested {what} · dismissed</p>;
  if (suggestion.status === "done") {
    return (
      <p className="mt-2 text-[11px] text-muted">
        🤖 {suggestion.decision === "allow" ? `Agent sent the ${what} automatically · ${rule}` : `Suggested ${what} · you confirmed`}
      </p>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-moss/30 bg-moss/5 p-2.5 text-[12.5px]">
      <p className="text-[11px] font-semibold uppercase tracking-wide">
        <span className="text-moss">🤖 Agent suggests · {what}</span>
        <span className="font-normal normal-case tracking-normal text-muted"> — {rule}</span>
      </p>
      {suggestion.action === "book" && <p className="mt-1 text-[13px] font-semibold text-ink">📅 {suggestion.body}</p>}
      {suggestion.action === "reply" &&
        (editing ? (
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={REPLY_MAX} rows={3} className="mt-1.5 w-full rounded-lg border border-line bg-card p-2 text-[13px] focus:border-moss/40 focus:outline-none" />
        ) : (
          suggestion.body && <p className="mt-1 text-[13px] leading-relaxed text-ink">{suggestion.body}</p>
        ))}
      {suggestion.reason && <p className="mt-1 text-[11.5px] italic text-muted">Why: {suggestion.reason}</p>}
      <div className="mt-2 flex gap-1.5">
        <button type="button" disabled={disabled} onClick={() => void onDecide(true, editing ? draft : undefined)} className="h-7 rounded-full bg-moss px-3 text-[12px] font-semibold text-shell disabled:opacity-50">
          ✓ Confirm
        </button>
        {suggestion.action === "reply" && (
          <button type="button" disabled={disabled} onClick={() => setEditing((v) => !v)} className="h-7 rounded-full border border-line px-3 text-[12px] hover:bg-card disabled:opacity-50">
            {editing ? "Cancel edit" : "Edit"}
          </button>
        )}
        <button type="button" disabled={disabled} onClick={() => void onDecide(false)} className="h-7 rounded-full px-3 text-[12px] text-muted hover:bg-card hover:text-ink disabled:opacity-50">
          Dismiss
        </button>
      </div>
    </div>
  );
}
