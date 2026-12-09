import { TOPIC_LABEL, TOPICS, type Sentiment } from "@/lib/feedback";
import { SOURCES } from "@/lib/sources";
import type { Interaction } from "@/lib/types";

/** Business charts for the dashboard: plain HTML bars, exact numbers on hover (title). */

const TONE: Record<Sentiment, { label: string; color: string }> = {
  positive: { label: "Positive", color: "var(--color-moss)" },
  neutral: { label: "Neutral", color: "var(--color-line-strong)" },
  mixed: { label: "Mixed", color: "var(--color-honey)" },
  negative: { label: "Negative", color: "var(--color-clay)" },
};
const ORDER: Sentiment[] = ["positive", "neutral", "mixed", "negative"];

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

function Frame({ kicker, title, children, className = "" }: { kicker: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-card p-4 ${className}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{kicker}</p>
      <h2 className="mt-1 font-display text-xl">{title}</h2>
      {children}
    </section>
  );
}

function ToneLegend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-soft">
      {ORDER.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: TONE[s].color }} />
          {TONE[s].label}
        </li>
      ))}
    </ul>
  );
}

/** One bar split by sentiment, 2px gaps between segments. */
function ToneBar({ items, name, height = "h-3" }: { items: Interaction[]; name: string; height?: string }) {
  const rated = items.filter((i) => i.sentiment);
  return (
    <div className={`flex ${height} w-full gap-[2px] overflow-hidden rounded bg-paper`}>
      {ORDER.map((s) => {
        const n = rated.filter((i) => i.sentiment === s).length;
        return n ? (
          <div key={s} title={`${name} · ${TONE[s].label}: ${n} (${pct(n, rated.length)}%)`} style={{ width: `${pct(n, rated.length)}%`, background: TONE[s].color }} />
        ) : null;
      })}
    </div>
  );
}

/** Satisfaction on public feedback (reviews and comments), overall and per platform. */
function Satisfaction({ inbox }: { inbox: Interaction[] }) {
  const publicSources = SOURCES.filter((s) => s.kind !== "message");
  const feedback = inbox.filter((i) => i.kind !== "message");
  const rated = feedback.filter((i) => i.sentiment);
  const positive = rated.filter((i) => i.sentiment === "positive").length;
  const negative = rated.filter((i) => i.sentiment === "negative").length;
  const waiting = feedback.length - rated.length;

  return (
    <Frame kicker="Reviews and public comments" title="Customer satisfaction">
      <div className="mt-3 flex items-end gap-6">
        <p className="font-display text-4xl leading-none">{pct(positive, rated.length)}%<span className="ml-1.5 font-sans text-xs text-muted">positive</span></p>
        <p className="font-display text-2xl leading-none text-clay">{pct(negative, rated.length)}%<span className="ml-1.5 font-sans text-xs text-muted">negative</span></p>
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {rated.length} rated{waiting ? ` · ${waiting} still being read` : ""}
      </p>
      <div className="mt-3"><ToneBar items={feedback} name="All platforms" height="h-4" /></div>

      <ul className="mt-4 space-y-2.5">
        {publicSources.map((s) => {
          const list = feedback.filter((i) => i.source === s.id);
          const r = list.filter((i) => i.sentiment);
          const stars = list.flatMap((i) => (i.rating === null ? [] : [i.rating]));
          const avg = stars.length ? (stars.reduce((a, b) => a + b, 0) / stars.length).toFixed(1) : null;
          return (
            <li key={s.id} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-[12px]">
              <span className="truncate text-ink-soft">
                {s.label}
                {avg && <span className="ml-1 text-honey" title={`Average of ${stars.length} star ratings`}>★{avg}</span>}
              </span>
              {r.length ? <ToneBar items={list} name={s.label} /> : <span className="text-muted">No ratings yet</span>}
              <span className="text-right font-semibold" title={`${r.length} rated`}>{r.length ? `${pct(r.filter((i) => i.sentiment === "positive").length, r.length)}%` : "—"}</span>
            </li>
          );
        })}
      </ul>
      <ToneLegend />
    </Frame>
  );
}

/** Which platforms customers use to reach the business. */
function Platforms({ inbox, period }: { inbox: Interaction[]; period: string }) {
  const rows = SOURCES.map((s) => ({ ...s, n: inbox.filter((i) => i.source === s.id).length })).sort((a, b) => b.n - a.n);
  const max = Math.max(1, ...rows.map((r) => r.n));
  const KIND = { review: "reviews", comment: "comments", message: "messages" } as const;

  return (
    <Frame kicker={period} title="Where customers reach you">
      <p className="mt-1 text-xs text-muted">{inbox.length} reviews, comments and messages in this period</p>
      <ul className="mt-3 space-y-2.5">
        {rows.map((r) => (
          <li key={r.id} title={`${r.label}: ${r.n} ${KIND[r.kind]} (${pct(r.n, inbox.length)}%)`}>
            <div className="flex justify-between text-[12px]">
              <span className="text-ink-soft">{r.label} <span className="text-muted">· {KIND[r.kind]}</span></span>
              <span><span className="font-semibold">{r.n}</span> <span className="text-muted">{pct(r.n, inbox.length)}%</span></span>
            </div>
            <div className="mt-1 h-2 rounded-r bg-paper">
              {r.n > 0 && <div className="h-full rounded-r bg-moss" style={{ width: `${(r.n / max) * 100}%` }} />}
            </div>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** What customers bring up, and how they feel about each topic. */
function Topics({ inbox }: { inbox: Interaction[] }) {
  const rows = TOPICS.map((t) => ({ t, list: inbox.filter((i) => i.topic === t) }))
    .filter((r) => r.list.length)
    .sort((a, b) => b.list.length - a.list.length);
  const max = Math.max(1, ...rows.map((r) => r.list.length));

  return (
    <Frame kicker="Every source" title="What customers talk about" className="lg:col-span-2">
      {rows.length === 0 && <p className="mt-3 text-sm text-muted">No topics yet. The agent labels each item as it reads it.</p>}
      <ul className="mt-3 space-y-2.5">
        {rows.map(({ t, list }) => (
          <li key={t} className="grid grid-cols-[10rem_1fr_2rem] items-center gap-3 text-[12px]">
            <span className="truncate text-ink-soft">{TOPIC_LABEL[t]}</span>
            <div style={{ width: `${(list.length / max) * 100}%` }}><ToneBar items={list} name={TOPIC_LABEL[t]} /></div>
            <span className="text-right font-semibold">{list.length}</span>
          </li>
        ))}
      </ul>
      {rows.length > 0 && <ToneLegend />}
    </Frame>
  );
}

export function DashboardCharts({ inbox: everything, period }: { inbox: Interaction[]; period: string }) {
  const inbox = everything.filter((i) => i.topic !== "spam"); // spam is not customer feedback
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Satisfaction inbox={inbox} />
      <Platforms inbox={inbox} period={period} />
      <Topics inbox={inbox} />
    </div>
  );
}
