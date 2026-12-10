import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { posts, replies, suggestions, users } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { isSentiment, isTopic, type Sentiment, type Topic } from "@/lib/feedback";
import { OWNER_HANDLE } from "@/lib/owner";
import { isSource, sourceKind, sourceLabel, SOURCES, type SourceId } from "@/lib/sources";
import type { Interaction, InteractionState, Suggestion } from "@/lib/types";

async function ownerId() {
  await ensureSeed();
  const [owner] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.handle, OWNER_HANDLE));
  if (!owner) throw new Error("Owner account missing");
  return owner;
}

/** After this many unusable answers the agent gives the item up and it goes to the owner. */
export const AGENT_MAX_TRIES = 3;

function stateOf(answered: boolean, list: Suggestion[], labelled: boolean, topic: string | null, failures: number): InteractionState {
  if (list.some((s) => s.status === "pending")) return "needs-you";
  if (list.length || answered) return "handled";
  if (!labelled) return failures >= AGENT_MAX_TRIES ? "needs-you" : "new";
  // The agent has read it (one call gives labels and actions) but proposed nothing.
  return topic === "spam" ? "spam" : "needs-you";
}

/** Every comment/review on the owner's content, newest first, across all sources. */
export async function getInbox(): Promise<Interaction[]> {
  const owner = await ownerId();
  const rows = await db
    .select({
      id: replies.id,
      body: replies.body,
      parentReplyId: replies.parentReplyId,
      liked: replies.likedByAuthor,
      sentiment: replies.sentiment,
      topic: replies.topic,
      rating: replies.rating,
      agentFailures: replies.agentFailures,
      createdAt: replies.createdAt,
      authorId: replies.authorId,
      postId: posts.id,
      postBody: posts.body,
      source: posts.source,
      name: users.name,
      handle: users.handle,
      accent: users.accent,
      avatarUrl: users.avatarUrl,
    })
    .from(replies)
    .innerJoin(posts, eq(replies.postId, posts.id))
    .innerJoin(users, eq(replies.authorId, users.id))
    .where(eq(posts.authorId, owner.id))
    .orderBy(desc(replies.createdAt));

  const comments = rows.filter((r) => r.parentReplyId === null && r.authorId !== owner.id);
  const ids = comments.map((c) => c.id);
  const sugs = ids.length ? await db.select().from(suggestions).where(inArray(suggestions.replyId, ids)) : [];

  return comments.map((c) => {
    const list = sugs
      .filter((s) => s.replyId === c.id)
      .map((s) => ({ ...s, createdAt: s.createdAt.toISOString() }) as Suggestion);
    const answers = rows
      .filter((r) => r.parentReplyId === c.id)
      .reverse()
      .map((r) => ({ id: r.id, body: r.body, createdAt: r.createdAt.toISOString() }));
    return {
      id: c.id,
      source: c.source,
      kind: sourceKind(c.source),
      author: { name: c.name, handle: c.handle, accent: c.accent, avatarUrl: c.avatarUrl },
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      liked: c.liked,
      sentiment: isSentiment(c.sentiment) ? c.sentiment : null,
      topic: isTopic(c.topic) ? c.topic : null,
      rating: c.rating,
      post: { id: c.postId, body: c.postBody },
      answers,
      suggestions: list,
      state: stateOf(answers.length > 0, list, c.sentiment !== null, c.topic, c.agentFailures),
    };
  });
}

/** Items the agent has not read yet: no labels. One LLM call gives labels and actions, so a labelled item is done. */
export async function getAgentQueue() {
  const owner = await ownerId();
  // classifyOnly: already has suggestions (handled before labels existed, or labelling failed): labels only.
  const { rows } = await pool.query<{ id: number; text: string; source: string; author: string; classifyOnly: boolean; rating: number | null }>(
    `select * from (
       select r.id, r.body as text, p.source, u.name as author, r.created_at, r.sentiment, r.rating, r.agent_failures,
              exists (select 1 from suggestions s where s.reply_id = r.id) as "classifyOnly"
         from replies r join posts p on p.id = r.post_id join users u on u.id = r.author_id
        where p.author_id = $1 and r.author_id <> $1 and r.parent_reply_id is null) q
      where q.sentiment is null and q.agent_failures < $2
      order by q.created_at`,
    [owner.id, AGENT_MAX_TRIES],
  );
  return rows.map(({ id, text, source, author, classifyOnly, rating }) => ({
    id, text, source, author, classifyOnly,
    ...(rating !== null && { rating }),
    kind: sourceKind(source),
    business: owner.name,
  }));
}

/**
 * Replies the owner sent (typed by hand, or an agent draft they confirmed, edited or not), for the agent to copy
 * their style. Replies the rules sent without the owner are left out. Same kind as the batch first, then edited
 * ones (they show what the owner changes), then the newest.
 */
export async function styleExamples(kinds: string[], limit = 8) {
  if (!kinds.length) return [];
  const owner = await ownerId();
  const { rows } = await pool.query<{ customer: string; source: string; topic: string | null; sent: string; draft: string | null }>(
    `select c.body as customer, p.source, c.topic, a.body as sent, s.draft
       from replies a
       join replies c on c.id = a.parent_reply_id
       join posts p on p.id = a.post_id
       left join suggestions s on s.reply_id = c.id and s.action = 'reply' and s.status = 'done' and s.body = a.body
      where a.author_id = $1 and p.author_id = $1 and (s.id is null or s.decision = 'ask')
      order by a.created_at desc
      limit 100`,
    [owner.id],
  );
  const score = (r: (typeof rows)[number]) => (kinds.includes(sourceKind(r.source)) ? 2 : 0) + (r.draft && r.draft !== r.sent ? 1 : 0);
  return rows
    .map((r) => ({ r, score: score(r) }))
    .sort((a, b) => b.score - a.score) // stable: newest first within a score
    .slice(0, limit)
    .map(({ r }) => ({
      kind: sourceKind(r.source),
      source: r.source,
      ...(r.topic && { topic: r.topic }),
      customer: r.customer.slice(0, 500),
      ...(r.draft && r.draft !== r.sent && { agentDraft: r.draft }),
      sent: r.sent,
    }));
}

/** Store the agent's sentiment and topic for one customer item. */
export async function classify(replyId: number, sentiment: Sentiment, topic: Topic) {
  const rows = await db.update(replies).set({ sentiment, topic }).where(eq(replies.id, replyId)).returning({ id: replies.id });
  return rows.length > 0;
}

/** The agent got no usable answer for this item. Returns the new count; at AGENT_MAX_TRIES it leaves the queue. */
export async function agentFailed(replyId: number) {
  const [row] = await db.update(replies).set({ agentFailures: sql`${replies.agentFailures} + 1` })
    .where(eq(replies.id, replyId)).returning({ failures: replies.agentFailures });
  return row?.failures ?? null;
}

/** An incoming comment or message from a source, as a platform sync would deliver it. */
/** Validates an incoming item { source, author, text, rating? }; rating 1–5 is kept for Google reviews only. */
export function parseIncoming(p: Record<string, unknown> | null): { source: SourceId; author: string; text: string; rating: number | null } | string {
  const author = typeof p?.author === "string" ? p.author.trim().slice(0, 60) : "";
  const text = typeof p?.text === "string" ? p.text.trim().slice(0, 2000) : "";
  if (!isSource(p?.source) || !author || !text) return `Need source (${SOURCES.map((s) => s.id).join("|")}), author, text`;
  const r = p.rating;
  const rating = p.source === "google" && typeof r === "number" && Number.isInteger(r) && r >= 1 && r <= 5 ? r : null;
  return { source: p.source, author, text, rating };
}

export async function addIncoming(input: { source: SourceId; author: string; text: string; rating?: number | null }) {
  const owner = await ownerId();
  let [post] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.authorId, owner.id), eq(posts.source, input.source)))
    .orderBy(desc(posts.createdAt))
    .limit(1);
  // Message sources need no post of ours: open their channel on the first message.
  if (!post && sourceKind(input.source) === "message") {
    [post] = await db.insert(posts).values({ authorId: owner.id, source: input.source, body: `${sourceLabel(input.source)} messages` }).returning({ id: posts.id });
  }
  if (!post) return null;
  const handle = input.author.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "anonymous";
  await db.insert(users).values({ handle, name: input.author, accent: "indigo" }).onConflictDoNothing();
  const [author] = await db.select({ id: users.id }).from(users).where(eq(users.handle, handle));
  const [row] = await db.insert(replies).values({ postId: post.id, authorId: author.id, body: input.text, rating: input.rating ?? null }).returning({ id: replies.id });
  return row;
}

/** The owner acting by hand on one comment. */
export async function ownerAct(replyId: number, action: "like" | "unlike" | "reply", body = "") {
  const owner = await ownerId();
  const [target] = await db
    .select({ postId: replies.postId, authorId: posts.authorId, parent: replies.parentReplyId })
    .from(replies)
    .innerJoin(posts, eq(replies.postId, posts.id))
    .where(eq(replies.id, replyId));
  if (!target || target.authorId !== owner.id || target.parent !== null) return false;
  if (action === "reply") {
    await db.insert(replies).values({ postId: target.postId, authorId: owner.id, body, parentReplyId: replyId });
  } else {
    await db.update(replies).set({ likedByAuthor: action === "like" }).where(eq(replies.id, replyId));
  }
  // Acting by hand settles the agent's open suggestion for the same action.
  await db
    .update(suggestions)
    .set({ status: action === "like" ? "done" : "dismissed" })
    .where(and(eq(suggestions.replyId, replyId), eq(suggestions.action, action === "reply" ? "reply" : "like"), eq(suggestions.status, "pending")));
  return true;
}
