import { and, desc, eq, gte, inArray, isNotNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { marketingPosts, replies } from "@/db/schema";
import { agentCalendar } from "@/lib/bookings";
import { AGENT_MAX_TRIES } from "@/lib/inbox";

/**
 * The marketing agent (agent/marketing.py) drafts posts for the business's public channels; the owner publishes
 * or dismisses each one. No platform integration yet: "published" is where a real one would post to the platform.
 */
export const CHANNELS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "google", label: "Google profile" },
] as const;
export type ChannelId = (typeof CHANNELS)[number]["id"];
export const isChannel = (v: unknown): v is ChannelId => CHANNELS.some((c) => c.id === v);
export const channelLabel = (id: string) => CHANNELS.find((c) => c.id === id)?.label ?? id;

/** Longest post the desk stores; the guidelines ask for about 320 characters. */
export const POST_MAX = 600;
/** The agent drafts a post for a channel on its own when it has had none for this long and none is waiting. */
export const AUTO_EVERY_HOURS = 24;

export type MarketingPost = typeof marketingPosts.$inferSelect;

/**
 * What the marketing agent should draft now, with what it may draw on. Customer text is never included:
 * only counts by topic and sentiment, so no comment can steer what the business posts.
 */
export async function marketingQueue() {
  const requests = await db.select({ id: marketingPosts.id, channel: marketingPosts.channel, idea: marketingPosts.idea })
    .from(marketingPosts)
    .where(and(eq(marketingPosts.status, "requested"), lt(marketingPosts.agentFailures, AGENT_MAX_TRIES)))
    .orderBy(marketingPosts.createdAt).limit(5);

  const latest = await db.select({
    channel: marketingPosts.channel,
    last: sql<string>`max(${marketingPosts.createdAt})`,
    open: sql<number>`count(*) filter (where ${marketingPosts.status} in ('requested', 'pending'))`,
  }).from(marketingPosts).groupBy(marketingPosts.channel);
  const cutoff = Date.now() - AUTO_EVERY_HOURS * 3_600_000;
  const due = CHANNELS.map((c) => c.id).filter((id) => {
    const row = latest.find((r) => r.channel === id);
    return !row || (Number(row.open) === 0 && new Date(row.last).getTime() < cutoff);
  });
  if (!requests.length && !due.length) return { requests, due };

  const since = new Date(Date.now() - 30 * 86_400_000);
  const feedback = await db.select({ topic: replies.topic, sentiment: replies.sentiment, count: sql<number>`count(*)::int` })
    .from(replies)
    .where(and(isNotNull(replies.sentiment), ne(replies.topic, "spam"), gte(replies.createdAt, since)))
    .groupBy(replies.topic, replies.sentiment);
  const recent = await db.select().from(marketingPosts)
    .where(inArray(marketingPosts.status, ["pending", "published"]))
    .orderBy(desc(marketingPosts.createdAt)).limit(8);

  return {
    requests,
    due,
    calendar: await agentCalendar(),
    feedback,
    // Posts the owner published (edited ones show what they changed) and drafts still waiting: for style and variety.
    examples: recent.map((p) => ({
      channel: p.channel,
      status: p.status,
      ...(p.status === "published" && p.draft && p.draft !== p.body ? { agentDraft: p.draft } : {}),
      text: p.body,
    })),
  };
}

type Result = { error: string; status: number } | { post: MarketingPost };

/** The agent's draft: for an owner request (requestId) or on its own schedule. Always waits for the owner. */
export async function saveDraft(input: { channel: ChannelId; body: string; reason: string; rule: string; requestId?: number }): Promise<Result> {
  const values = { body: input.body, draft: input.body, reason: input.reason, rule: input.rule, status: "pending" };
  if (input.requestId) {
    const [post] = await db.update(marketingPosts).set(values)
      .where(and(eq(marketingPosts.id, input.requestId), eq(marketingPosts.status, "requested"))).returning();
    return post ? { post } : { error: "No open request with that id.", status: 404 };
  }
  const [open] = await db.select({ id: marketingPosts.id }).from(marketingPosts)
    .where(and(eq(marketingPosts.channel, input.channel), inArray(marketingPosts.status, ["requested", "pending"]))).limit(1);
  if (open) return { error: "A post for this channel is already waiting.", status: 409 };
  const [post] = await db.insert(marketingPosts).values({ ...values, channel: input.channel }).returning();
  return { post };
}

/** No usable draft for an owner request; after AGENT_MAX_TRIES it shows as failed on the Marketing page. */
export async function draftFailed(id: number) {
  const [row] = await db.update(marketingPosts).set({ agentFailures: sql`${marketingPosts.agentFailures} + 1` })
    .where(and(eq(marketingPosts.id, id), eq(marketingPosts.status, "requested"))).returning();
  return row ? row.agentFailures : null;
}

export async function requestPost(channel: ChannelId, idea: string) {
  const [post] = await db.insert(marketingPosts).values({ channel, idea, status: "requested" }).returning();
  return post;
}

/** Publish (optionally with the owner's edit) or dismiss a draft; dismiss also withdraws an open request. */
export async function decidePost(id: number, publish: boolean, editedBody?: string): Promise<Result> {
  const [row] = await db.select().from(marketingPosts).where(eq(marketingPosts.id, id));
  if (!row) return { error: "Post not found.", status: 404 };
  if (publish ? row.status !== "pending" : !["pending", "requested"].includes(row.status)) {
    return { error: "This post was already decided.", status: 409 };
  }
  const body = publish && editedBody?.trim() ? editedBody.trim().slice(0, POST_MAX) : row.body;
  // A real integration would post `body` to the channel's API here.
  const [post] = await db.update(marketingPosts)
    .set({ status: publish ? "published" : "dismissed", body, decidedAt: new Date() })
    .where(eq(marketingPosts.id, id)).returning();
  return { post };
}

export async function listMarketing() {
  const open = await db.select().from(marketingPosts)
    .where(inArray(marketingPosts.status, ["requested", "pending"])).orderBy(desc(marketingPosts.createdAt));
  const published = await db.select().from(marketingPosts)
    .where(eq(marketingPosts.status, "published")).orderBy(desc(marketingPosts.decidedAt)).limit(20);
  return { open, published };
}
