"use client";

import { useState } from "react";

type AgentAction = {
  id: string;
  tool: "like" | "reply" | "post";
  item_id: string | null;
  text: string;
  reason: string;
};

type ChatMessage = { role: "user" | "assistant"; content: string };

export function AgentChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "I’m your Murmur agent. I can review the feed, suggest likes and replies, and draft posts. Nothing is published until you approve it." },
  ]);
  const [actions, setActions] = useState<AgentAction[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The agent request failed.");
      setMessages((current) => [...current, { role: "assistant", content: data.reply }]);
      setActions((current) => [...current, ...(data.actions || [])]);
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", content: error instanceof Error ? error.message : "The agent could not respond." }]);
    } finally {
      setBusy(false);
    }
  }

  async function decide(action: AgentAction, approve: boolean) {
    if (!approve) {
      setActions((current) => current.filter((item) => item.id !== action.id));
      setNotice("Suggestion rejected.");
      return;
    }
    try {
      const response = await fetch("/api/agent/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not execute the approved action.");
      setActions((current) => current.filter((item) => item.id !== action.id));
      setNotice(data.message || "Approved action completed.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Action failed.");
    }
  }

  return (
    <section className="min-h-[calc(100vh-3.5rem)]">
      <div className="border-b border-line px-5 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-moss">Murmur assistant</p>
        <h1 className="mt-1 font-display text-3xl tracking-tight">Agent chat</h1>
        <p className="mt-2 text-sm text-muted">Review the feed together. You stay in control of every public action.</p>
      </div>
      <div className="space-y-4 px-4 py-5 sm:px-6">
        {messages.map((message, index) => (
          <div key={index} className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-moss text-white" : "bg-card text-ink"}`}>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider opacity-65">{message.role === "user" ? "You" : "Agent"}</p>
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
        ))}
        {busy && <p className="text-sm text-muted">The agent is thinking…</p>}
      </div>
      {actions.length > 0 && (
        <div className="space-y-3 border-y border-line bg-paper/60 px-4 py-5 sm:px-6">
          <h2 className="font-display text-xl">Pending approval <span className="text-sm font-sans text-muted">({actions.length})</span></h2>
          {actions.map((action) => (
            <article key={action.id} className="rounded-2xl border border-line bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-moss">{action.tool}</span>
                <span className="text-xs text-muted">{action.item_id ? `Source ${action.item_id}` : "New post"}</span>
              </div>
              {action.text ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{action.text}</p> : <p className="mt-3 text-sm">Like this post?</p>}
              <p className="mt-2 text-xs text-muted">{action.reason}</p>
              <div className="mt-4 flex gap-2">
                <button onClick={() => decide(action, true)} className="rounded-full bg-moss px-4 py-2 text-xs font-semibold text-white hover:opacity-90">Approve</button>
                <button onClick={() => decide(action, false)} className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink hover:bg-paper">Reject</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {notice && <p role="status" className="px-5 pt-3 text-xs text-muted">{notice}</p>}
      <form onSubmit={sendMessage} className="sticky bottom-0 border-t border-line bg-shell/95 p-3 backdrop-blur sm:p-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={2} placeholder="Ask the agent to review posts, draft replies, or prepare a post…" className="min-h-12 flex-1 resize-y rounded-2xl border border-line bg-card px-4 py-3 text-sm outline-none focus:border-moss" />
          <button disabled={busy || !draft.trim()} className="rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{busy ? "…" : "Send"}</button>
        </div>
      </form>
    </section>
  );
}
