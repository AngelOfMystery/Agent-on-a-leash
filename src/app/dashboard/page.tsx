import { DashboardCharts } from "@/components/dashboard-charts";
import { DashboardChat } from "@/components/dashboard-chat";
import { OwnerLogin } from "@/components/owner-login";
import { Shell } from "@/components/shell";
import { formatExact, formatRelative } from "@/lib/format";
import { upcomingBookings } from "@/lib/bookings";
import { getInbox } from "@/lib/inbox";
import { RULES, RULE_LABEL } from "@/lib/rules";
import { getOwner } from "@/lib/session";
import { SOURCES, sourceLabel } from "@/lib/sources";

export const dynamic = "force-dynamic";

const PILL: Record<string, string> = {
  allow: "bg-emerald-100 text-emerald-800",
  ask: "bg-amber-100 text-amber-800",
};

function Stat({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl leading-none text-ink">{value}</p>
      <p className="mt-2 text-xs text-muted">{note}</p>
    </div>
  );
}

function Card({ title, kicker, children }: { title: string; kicker: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{kicker}</p>
      <h2 className="mt-1 font-display text-xl">{title}</h2>
      {children}
    </section>
  );
}

/** A Card that starts folded; the summary line stays visible. */
function Fold({ title, kicker, summary, children }: { title: string; kicker: string; summary: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-line bg-card p-4">
      <summary className="flex cursor-pointer list-none items-end justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{kicker}</p>
          <h2 className="mt-1 font-display text-xl">{title}</h2>
        </div>
        <span className="shrink-0 text-xs text-muted">
          {summary} <span className="inline-block transition-transform group-open:rotate-90">›</span>
        </span>
      </summary>
      {children}
    </details>
  );
}

/** Page 2: how the automatic agent is doing, across sources. No manual runs: the agent loop polls every 15 s. */
export default async function DashboardPage() {
  const owner = await getOwner();
  if (!owner) return <OwnerLogin />;

  const [inbox, bookings] = await Promise.all([getInbox(), upcomingBookings()]);
  const count = (state: string, list = inbox) => list.filter((i) => i.state === state).length;
  const activity = inbox
    .flatMap((i) => i.suggestions.map((s) => ({ ...s, source: i.source, author: i.author.name, text: i.body })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const auto = activity.filter((s) => s.decision === "allow").length;
  const last = activity[0]?.createdAt;

  return (
    <Shell active="dashboard" business={owner.name}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl tracking-tight">Dashboard</h1>
          <p className="mt-1 text-[13px] text-muted">The agent checks every source automatically every 15 seconds.</p>
        </div>
        <div className="rounded-xl border border-line bg-card px-3 py-2 text-right">
          <p className="flex items-center justify-end gap-2 text-xs font-bold"><span className="h-2 w-2 rounded-full bg-moss" /> AUTOMATIC</p>
          <p className="mt-1 text-[10.5px] text-muted" suppressHydrationWarning>
            {last ? `Last agent decision ${formatRelative(last)} ago` : "No agent decisions yet"}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Needs you" value={count("needs-you")} note="Suggestions waiting for approval" />
        <Stat label="Agent reading" value={count("new")} note="Arrived, not processed yet" />
        <Stat label="Done automatically" value={auto} note="Safe likes sent by the agent" />
        <Stat label="Bookings" value={bookings.filter((b) => b.status === "confirmed").length} note={`Upcoming · ${bookings.filter((b) => b.status === "requested").length} requests waiting`} />
      </div>

      <div className="mt-4 space-y-4">
        <DashboardCharts inbox={inbox} />

        <Card kicker="Sources" title="By platform">
          <table className="mt-3 w-full text-left text-[13px]">
            <thead className="text-[10.5px] uppercase tracking-wider text-muted">
              <tr><th className="py-1.5 font-semibold">Source</th><th className="font-semibold">Total</th><th className="font-semibold">Needs you</th><th className="font-semibold">Handled</th><th className="font-semibold">Latest</th></tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => {
                const list = inbox.filter((i) => i.source === s.id);
                return (
                  <tr key={s.id} className="border-t border-line">
                    <td className="py-2 font-semibold">{s.label}</td>
                    <td>{list.length}</td>
                    <td>{count("needs-you", list)}</td>
                    <td>{count("handled", list)}</td>
                    <td className="text-muted" suppressHydrationWarning>{list[0] ? formatRelative(list[0].createdAt) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Fold kicker="Audit trail" title="Agent activity" summary={`${activity.length} decisions`}>
          {activity.length === 0 && <p className="mt-3 text-sm text-muted">No agent decisions yet. Is agent/main.py running?</p>}
          <ul className="mt-2">
            {activity.slice(0, 25).map((a) => (
              <li key={a.id} className="flex gap-3 border-t border-line py-2.5 first:border-t-0">
                <span className={`mt-0.5 h-fit shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${PILL[a.decision]}`}>{a.decision}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px]">
                    <span className="font-semibold capitalize">{a.action}</span> on {a.author} · {sourceLabel(a.source)}
                    <span className="text-muted"> · {RULE_LABEL[a.rule] ?? a.rule} · {a.status}</span>
                  </p>
                  <p className="truncate text-[12px] text-muted">“{a.text}”</p>
                </div>
                <time className="shrink-0 text-[11px] text-muted" title={formatExact(a.createdAt)} suppressHydrationWarning>{formatRelative(a.createdAt)}</time>
              </li>
            ))}
          </ul>
        </Fold>

        <Fold kicker="Code, not the model · agent/rules.py" title="Safety rules" summary={`${RULES.length} rules`}>
          <p className="mt-1 text-xs text-muted">The model only proposes. These rules decide, first match wins; the model cannot override them. Spam and scams are already filtered by the platforms.</p>
          <ul className="mt-3 space-y-1.5">
            {RULES.map((r) => (
              <li key={r.id} className="flex items-start gap-3 rounded-xl bg-paper p-2.5">
                <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${PILL[r.decision]}`}>{r.decision}</span>
                <p className="text-[12.5px]"><span className="font-semibold">{r.id}</span> <span className="text-muted">— {r.detail}</span></p>
              </li>
            ))}
          </ul>
        </Fold>

        <DashboardChat />
      </div>
    </Shell>
  );
}
