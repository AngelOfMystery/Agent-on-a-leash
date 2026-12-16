import { DraftCard, RequestForm } from "@/components/marketing";
import { OwnerLogin } from "@/components/owner-login";
import { Shell } from "@/components/shell";
import { formatExact } from "@/lib/format";
import { AGENT_MAX_TRIES } from "@/lib/inbox";
import { AUTO_EVERY_HOURS, channelLabel, CHANNELS, listMarketing } from "@/lib/marketing";
import { getOwner } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Page 4: posts the marketing agent drafts for the public channels. Nothing is published until the owner says so. */
export default async function MarketingPage() {
  const owner = await getOwner();
  if (!owner) return <OwnerLogin />;
  const { open, published } = await listMarketing();

  return (
    <Shell active="marketing" business={owner.name}>
      <h1 className="font-display text-3xl tracking-tight">Marketing</h1>
      <p className="mt-1 text-[13px] text-muted">
        The marketing assistant drafts a post for each channel about once every {AUTO_EVERY_HOURS} hours, from your shop
        information, free times and what customers like. Nothing is published until you say so.
      </p>

      <section className="mt-5 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Waiting for you</p>
        <h2 className="mt-1 font-display text-xl">Drafts</h2>
        {open.length === 0 ? <p className="mt-2 text-sm text-muted">No drafts right now.</p> : (
          <ul className="mt-2">
            {open.map((p) => (
              <DraftCard key={p.id} label={channelLabel(p.channel)}
                d={{ id: p.id, channel: p.channel, idea: p.idea, body: p.body, reason: p.reason, rule: p.rule, status: p.status, failed: p.agentFailures >= AGENT_MAX_TRIES }} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Your idea</p>
        <h2 className="mt-1 font-display text-xl">Ask for a post</h2>
        <RequestForm channels={CHANNELS.map((c) => ({ id: c.id, label: c.label }))} />
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Done</p>
        <h2 className="mt-1 font-display text-xl">Published</h2>
        {published.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing published yet.</p> : (
          <ul className="mt-2">
            {published.map((p) => (
              <li key={p.id} className="border-t border-line py-2.5 first:border-t-0">
                <p className="text-[11.5px] text-muted">
                  <span className="font-semibold text-moss">{channelLabel(p.channel)}</span>
                  {p.decidedAt && ` · ${formatExact(p.decidedAt.toISOString())}`}
                  {p.draft && p.draft !== p.body && " · edited by you"}
                </p>
                <p className="mt-0.5 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{p.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}
