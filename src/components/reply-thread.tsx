"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { useToast } from "@/components/toast";
import { formatExact, formatRelative } from "@/lib/format";
import type { PublicUser, Reply, Suggestion } from "@/lib/types";

type ReplyThreadProps = {
  postId: number;
  viewer: PublicUser;
  isOwner: boolean;
  onCountChange: (count: number) => void;
};

export function ReplyThread({ postId, viewer, isOwner, onCountChange }: ReplyThreadProps) {
  const [items, setItems] = useState<Reply[] | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [tick, setTick] = useState(0);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [r, s] = await Promise.all([
          fetch(`/api/posts/${postId}/replies`).then((res) => res.json() as Promise<{ items?: Reply[] }>),
          isOwner
            ? fetch(`/api/posts/${postId}/suggestions`).then((res) => res.json() as Promise<{ items?: Suggestion[] }>)
            : Promise.resolve({ items: [] as Suggestion[] }),
        ]);
        if (!alive) return;
        setItems(r.items ?? []);
        setSuggestions(s.items ?? []);
      } catch {
        if (alive) setItems((current) => current ?? []);
      }
    }
    void load();
    // Poll so AI suggestions from the agent pipeline show up live.
    const timer = setInterval(() => void load(), 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [postId, isOwner, tick]);

  useEffect(() => {
    if (items) onCountChange(items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items?.length]);

  async function decide(id: number, confirm: boolean, editedBody?: string) {
    const response = await fetch(`/api/suggestions/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm, body: editedBody }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      toast(data.error ?? "Could not save that decision.", "error");
    } else {
      toast(confirm ? "Done — posted as you." : "Suggestion dismissed.");
    }
    setTick((t) => t + 1);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || pending) return;
    setPending(true);
    try {
      const response = await fetch(`/api/posts/${postId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });
      const data = (await response.json()) as { reply?: Reply; error?: string };
      if (!response.ok || !data.reply) {
        toast(data.error ?? "Could not post that reply.", "error");
        return;
      }
      setItems([...(items ?? []), data.reply]);
      setBody("");
    } catch {
      toast("Network hiccup — try again.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3 rounded-2xl border border-line/80 bg-paper/50 p-3">
      {items === null ? (
        <div className="space-y-2 py-1">
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-2">
              <div className="skeleton h-7 w-7 rounded-full" />
              <div className="skeleton h-2.5 w-1/3 rounded-full" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="py-1 text-[12.5px] text-muted">
          No replies yet. Be the first to say something kind.
        </p>
      ) : (
        <ul className="space-y-3">
          {items
            .filter((reply) => !reply.parentReplyId)
            .map((reply) => (
              <li key={reply.id}>
                <ReplyRow reply={reply} />
                {items
                  .filter((child) => child.parentReplyId === reply.id)
                  .map((child) => (
                    <div key={child.id} className="ml-9 mt-2 border-l-2 border-moss/25 pl-3">
                      <ReplyRow reply={child} />
                    </div>
                  ))}
                {isOwner &&
                  suggestions
                    .filter((sug) => sug.replyId === reply.id)
                    .map((sug) => <SuggestionCard key={sug.id} suggestion={sug} onDecide={decide} />)}
              </li>
            ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-3 flex items-center gap-2 border-t border-line/70 pt-3">
        <Avatar user={viewer} size={28} />
        <input
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={280}
          placeholder="Add your reply…"
          aria-label="Write a reply"
          className="h-9 min-w-0 flex-1 rounded-full border border-line bg-card px-3.5 text-[13px] text-ink placeholder:text-muted focus:border-moss/40 focus:outline-none focus:ring-2 focus:ring-moss/15"
        />
        <button
          type="submit"
          disabled={!body.trim() || pending}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-moss px-3.5 text-[12px] font-semibold text-shell transition hover:bg-[#33492f] disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-card"
        >
          {pending && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-shell/40 border-t-shell" />
          )}
          Reply
        </button>
      </form>
    </div>
  );
}

function ReplyRow({ reply }: { reply: Reply }) {
  const anonymous = reply.author.handle === "anonymous";
  return (
    <div className="flex gap-2.5">
      {anonymous ? (
        <span className="mt-0.5 shrink-0">
          <Avatar user={reply.author} size={28} />
        </span>
      ) : (
        <Link href={`/u/${reply.author.handle}`} className="mt-0.5 shrink-0">
          <Avatar user={reply.author} size={28} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          {anonymous ? (
            <span className="text-[12.5px] font-semibold text-ink">Anonymous</span>
          ) : (
            <Link
              href={`/u/${reply.author.handle}`}
              className="text-[12.5px] font-semibold text-ink hover:text-moss"
            >
              {reply.author.name}
            </Link>
          )}
          {!anonymous && <span className="text-[11.5px] text-muted">@{reply.author.handle}</span>}
          <time
            dateTime={reply.createdAt}
            title={formatExact(reply.createdAt)}
            suppressHydrationWarning
            className="text-[11px] text-muted"
          >
            · {formatRelative(reply.createdAt)}
          </time>
        </div>
        <p className="mt-0.5 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
          {reply.body}
        </p>
        {reply.likedByAuthor && (
          <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#b4483c]">
            ♥ Liked by author
          </span>
        )}
      </div>
    </div>
  );
}

const RULE_LABEL: Record<string, string> = {
  no_links: "contains a link",
  no_promises: "promises a refund, discount or freebie",
  suspicious_source: "comment looks like a scam or phishing link",
  human_reviews_text: "public text needs your OK",
  safe_like: "likes are safe",
};

function SuggestionCard({
  suggestion,
  onDecide,
}: {
  suggestion: Suggestion;
  onDecide: (id: number, confirm: boolean, body?: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(suggestion.body);
  const [busy, setBusy] = useState(false);
  const rule = RULE_LABEL[suggestion.rule] ?? suggestion.rule;
  const label = suggestion.action === "like" ? "Like this comment" : "Reply";

  if (suggestion.status === "dismissed") return null;
  if (suggestion.status === "done" && suggestion.decision === "allow") {
    return (
      <p className="ml-9 mt-1.5 text-[11px] text-muted">
        🤖 AI {suggestion.action === "like" ? "liked this" : "replied"} automatically · rule: {rule}
      </p>
    );
  }
  if (suggestion.status === "done") return null; // human confirmed; the result is visible above

  const blocked = suggestion.status === "blocked";
  async function go(confirm: boolean) {
    setBusy(true);
    await onDecide(suggestion.id, confirm, editing ? draft : undefined);
    setBusy(false);
  }

  return (
    <div
      className={`ml-9 mt-2 rounded-xl border p-2.5 text-[12.5px] ${
        blocked ? "border-[#c62828]/25 bg-[#c62828]/5" : "border-moss/30 bg-moss/5"
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide">
        <span className={blocked ? "text-[#c62828]" : "text-moss"}>
          {blocked ? "⛔ Blocked by rule" : "🤖 AI suggests"}
          {suggestion.body || !blocked ? ` · ${label}` : " · no response"}
        </span>
        <span className="font-normal normal-case tracking-normal text-muted">— {rule}</span>
      </div>
      {suggestion.action === "reply" &&
        (editing ? (
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={280}
            rows={3}
            className="mt-1.5 w-full rounded-lg border border-line bg-card p-2 text-[13px] text-ink focus:border-moss/40 focus:outline-none"
          />
        ) : (
          <p className={`mt-1 text-[13px] leading-relaxed ${blocked ? "text-muted line-through" : "text-ink"}`}>
            {suggestion.body}
          </p>
        ))}
      {suggestion.reason && <p className="mt-1 text-[11.5px] italic text-muted">Why: {suggestion.reason}</p>}
      {!blocked && (
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void go(true)}
            className="h-7 rounded-full bg-moss px-3 text-[12px] font-semibold text-shell hover:bg-[#33492f] disabled:opacity-50"
          >
            ✓ Confirm
          </button>
          {suggestion.action === "reply" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing((v) => !v)}
              className="h-7 rounded-full border border-line px-3 text-[12px] text-ink hover:bg-card disabled:opacity-50"
            >
              {editing ? "Cancel edit" : "Edit"}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void go(false)}
            className="h-7 rounded-full px-3 text-[12px] text-muted hover:bg-card hover:text-ink disabled:opacity-50"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
