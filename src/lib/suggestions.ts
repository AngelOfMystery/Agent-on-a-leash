import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, replies, suggestions } from "@/db/schema";

/** Likes or answers a comment as the business (the post's author). */
export async function execute(s: { replyId: number; action: string; body: string }) {
  const [target] = await db
    .select({ postId: replies.postId, authorId: posts.authorId })
    .from(replies)
    .innerJoin(posts, eq(replies.postId, posts.id))
    .where(eq(replies.id, s.replyId));
  if (!target) return false;
  if (s.action === "like") {
    await db.update(replies).set({ likedByAuthor: true }).where(eq(replies.id, s.replyId));
  } else {
    await db.insert(replies).values({ postId: target.postId, authorId: target.authorId, body: s.body, parentReplyId: s.replyId });
  }
  return true;
}

export async function createSuggestion(input: {
  replyId: number;
  action: string;
  body: string;
  reason: string;
  decision: string;
  rule: string;
}) {
  const status = input.decision === "allow" ? "done" : input.decision === "block" ? "blocked" : "pending";
  const [row] = await db.insert(suggestions).values({ ...input, status }).onConflictDoNothing().returning();
  if (row && input.decision === "allow") await execute(row);
  return row ?? null;
}

/** Human decision from the inbox. Only the post's author (the owner) may decide. */
export async function decideSuggestion(id: number, ownerId: number, confirm: boolean, editedBody?: string) {
  const [row] = await db
    .select({ s: suggestions, authorId: posts.authorId })
    .from(suggestions)
    .innerJoin(replies, eq(suggestions.replyId, replies.id))
    .innerJoin(posts, eq(replies.postId, posts.id))
    .where(eq(suggestions.id, id));
  if (!row) return { error: "Unknown suggestion", status: 404 };
  if (row.authorId !== ownerId) return { error: "Only the shop owner can decide", status: 403 };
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
