import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, replies, suggestions } from "@/db/schema";
import { REPLY_MAX } from "@/lib/types";
import { bookingForReply, describeBooking, requestBooking, setBookingStatus } from "@/lib/bookings";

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
  booking?: { service: string; start: string; customer: string };
}) {
  const { booking: request, ...fields } = input;
  if (input.action === "book") {
    // A booking always waits for the owner, whatever the caller decided.
    fields.decision = "ask";
    const [source] = await db.select({ source: posts.source }).from(replies)
      .innerJoin(posts, eq(replies.postId, posts.id)).where(eq(replies.id, input.replyId));
    if (!source || !request) return { error: "A book suggestion needs an existing message and booking details", status: 400 };
    const result = await requestBooking({ replyId: input.replyId, source: source.source, ...request });
    if ("error" in result) return result;
    fields.body = describeBooking(result.booking);
  }
  const status = fields.decision === "allow" ? "done" : "pending";
  const [row] = await db.insert(suggestions).values({ ...fields, draft: fields.body, status }).onConflictDoNothing().returning();
  if (row && fields.decision === "allow") await execute(row);
  return { suggestion: row ?? null };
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

  if (row.s.action === "book") {
    const booking = await bookingForReply(row.s.replyId);
    if (!booking) return { error: "The booking request is gone", status: 404 };
    const result = await setBookingStatus(booking.id, confirm ? "confirmed" : "declined");
    if ("error" in result) return result;
    // The drafted reply tells the customer they are booked: it must not go out for a declined booking.
    if (!confirm) {
      await db.update(suggestions).set({ status: "dismissed" })
        .where(and(eq(suggestions.replyId, row.s.replyId), eq(suggestions.action, "reply"), eq(suggestions.status, "pending")));
    }
    return { ok: true, status: 200 };
  }

  if (confirm && row.s.action === "reply") {
    const [openBooking] = await db.select({ id: suggestions.id }).from(suggestions)
      .where(and(eq(suggestions.replyId, row.s.replyId), eq(suggestions.action, "book"), eq(suggestions.status, "pending")));
    if (openBooking) return { error: "Confirm or decline the booking first: this reply tells the customer they are booked.", status: 409 };
  }

  const body = (editedBody ?? row.s.body).trim().slice(0, REPLY_MAX);
  const claimed = await db
    .update(suggestions)
    .set({ status: confirm ? "done" : "dismissed", body })
    .where(and(eq(suggestions.id, id), eq(suggestions.status, "pending")))
    .returning({ id: suggestions.id });
  if (!claimed.length) return { error: "Already decided", status: 409 };
  if (confirm) await execute({ ...row.s, body });
  return { ok: true, status: 200 };
}
