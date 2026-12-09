import Link from "next/link";
import { InboxList } from "@/components/inbox";
import { OwnerLogin } from "@/components/owner-login";
import { Shell } from "@/components/shell";
import { getInbox } from "@/lib/inbox";
import { getOwner } from "@/lib/session";
import { SOURCES, isSource } from "@/lib/sources";
import type { Interaction } from "@/lib/types";

export const dynamic = "force-dynamic";

const VIEWS = [
  { id: "todo", label: "To do", match: (i: Interaction) => i.state === "needs-you" || i.state === "new" },
  { id: "handled", label: "Handled", match: (i: Interaction) => i.state === "handled" },
  { id: "spam", label: "Spam", match: (i: Interaction) => i.state === "spam" },
  { id: "all", label: "All", match: () => true },
] as const;

type Props = { searchParams: Promise<{ source?: string; view?: string }> };

/** Page 1: every comment, review and private message, per source, with the agent's suggestions to confirm, edit or dismiss. */
export default async function InboxPage({ searchParams }: Props) {
  const owner = await getOwner();
  if (!owner) return <OwnerLogin />;

  const params = await searchParams;
  const source = isSource(params.source) ? params.source : null;
  const view = VIEWS.find((v) => v.id === params.view) ?? VIEWS[0];
  const all = await getInbox();
  const inSource = source ? all.filter((i) => i.source === source) : all;
  const items = inSource.filter(view.match);
  const todo = (list: Interaction[]) => list.filter(VIEWS[0].match).length;

  const href = (s: string | null, v: string) => {
    const q = new URLSearchParams();
    if (s) q.set("source", s);
    if (v !== "todo") q.set("view", v);
    const str = q.toString();
    return str ? `/?${str}` : "/";
  };
  const tabs = [{ id: null, label: "All sources", count: todo(all) }, ...SOURCES.map((s) => ({ id: s.id, label: s.label, count: todo(all.filter((i) => i.source === s.id)) }))];

  return (
    <Shell active="inbox" business={owner.name}>
      <h1 className="font-display text-3xl tracking-tight">Inbox</h1>
      <p className="mt-1 text-[13px] text-muted">
        Comments, reviews and private messages from every source. The agent checks new ones every 15 seconds; anything it writes waits for you.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.id ?? "all"}
            href={href(t.id, view.id)}
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
              source === t.id ? "border-moss bg-moss text-shell" : "border-line bg-card text-ink hover:border-line-strong"
            }`}
          >
            {t.label}
            {t.count > 0 && (
              <span className={`rounded-full px-1.5 text-[11px] ${source === t.id ? "bg-shell/20" : "bg-clay-soft text-clay"}`}>{t.count}</span>
            )}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex gap-4 border-b border-line text-[13px]">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={href(source, v.id)}
            className={`-mb-px border-b-2 pb-2 font-semibold ${view.id === v.id ? "border-moss text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {v.label} <span className="font-normal text-muted">{inSource.filter(v.match).length}</span>
          </Link>
        ))}
      </div>

      <InboxList items={items} showSource={!source} />
    </Shell>
  );
}
