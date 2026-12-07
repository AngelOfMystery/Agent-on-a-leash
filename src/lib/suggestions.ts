import { and, eq, inArray } from "drizzle-orm";
import { db, pool } from "@/db";
import { posts, replies, suggestions } from "@/db/schema";
import type { Suggestion } from "@/lib/types";

let schemaPromise: Promise<unknown> | null = null;

/** Adds the agent columns/table to databases created before they existed (e.g. the Vercel DB). */
export function ensureAgentSchema() {
  schemaPromise ??= pool.query(`
    ALTER TABLE replies ADD COLUMN IF NOT EXISTS parent_reply_id integer;
    ALTER TABLE replies ADD COLUMN IF NOT EXISTS liked_by_author boolean NOT NULL DEFAULT false;
    CREATE TABLE IF NOT EXISTS suggestions (
      id serial PRIMARY KEY,
      reply_id integer NOT NULL REFERENCES replies(id) ON DELETE CASCADE,
      action text NOT NULL,
      body text NOT NULL DEFAULT '',
      reason text NOT NULL DEFAULT '',
      decision text NOT NULL,
      rule text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS suggestions_reply_action_unique ON suggestions (reply_id, action);
  `).catch((error) => {
    schemaPromise = null;
    throw error;
  });
  return schemaPromise;
}

export async function listSuggestionsForPost(postId: number): Promise<Suggestion[]> {
  await ensureAgentSchema();
  const ids = (await db.select({ id: replies.id }).from(replies).where(eq(replies.postId, postId))).map((r) => r.id);
  if (!ids.length) return [];
  const rows = await db.select().from(suggestions).where(inArray(suggestions.replyId, ids));
  return rows.map(({ createdAt: _createdAt, ...rest }) => rest as Suggestion);
}

/** Runs a like/reply on behalf of the post's author. */
async function execute(s: { replyId: number; action: string; body: string }) {
  const [target] = await db
    .select({ postId: replies.postId, authorId: posts.authorId })
    .from(replies)
    .innerJoin(posts, eq(replies.postId, posts.id))
    .where(eq(replies.id, s.replyId));
  if (!target) return;
  if (s.action === "like") {
    await db.update(replies).set({ likedByAuthor: true }).where(eq(replies.id, s.replyId));
  } else {
    await db.insert(replies).values({ postId: target.postId, authorId: target.authorId, body: s.body, parentReplyId: s.replyId });
  }
}

export async function createSuggestion(input: {
  replyId: number;
  action: string;
  body: string;
  reason: string;
  decision: string;
  rule: string;
}) {
  await ensureAgentSchema();
  const status = input.decision === "allow" ? "done" : input.decision === "block" ? "blocked" : "pending";
  const [row] = await db
    .insert(suggestions)
    .values({ ...input, status })
    .onConflictDoNothing()
    .returning();
  if (row && input.decision === "allow") await execute(row);
  return row ?? null;
}

/** Human decision from the UI. Only the post's author may decide. */
export async function decideSuggestion(id: number, viewerId: number, confirm: boolean, editedBody?: string) {
  await ensureAgentSchema();
  const [row] = await db
    .select({ s: suggestions, authorId: posts.authorId })
    .from(suggestions)
    .innerJoin(replies, eq(suggestions.replyId, replies.id))
    .innerJoin(posts, eq(replies.postId, posts.id))
    .where(eq(suggestions.id, id));
  if (!row) return { error: "Unknown suggestion", status: 404 };
  if (row.authorId !== viewerId) return { error: "Only the post author can decide", status: 403 };
  if (row.s.status !== "pending") return { error: "Already decided", status: 409 };

  const body = (editedBody ?? row.s.body).trim().slice(0, 280);
  const claimed = await db
    .update(suggestions)
    .set({ status: confirm ? "done" : "dismissed", body })
    .where(and(eq(suggestions.id, id), eq(suggestions.status, "pending")))
    .returning({ id: suggestions.id });
  if (!claimed.length) return { error: "Already decided", status: 409 };
  if (confirm) await execute({ ...row.s, body });
  return { ok: true, status: 200 };
}
