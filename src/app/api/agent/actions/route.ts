import { eq } from "drizzle-orm";
import { db } from "@/db";
import { likes, posts, replies } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const viewer = await getCurrentUser();
    const body = await request.json() as { action?: { tool?: string; item_id?: string | null; text?: string } };
    const action = body.action;
    if (!action || !["like", "reply", "post"].includes(action.tool || "") || typeof action.text !== "string") {
      return Response.json({ error: "Invalid action." }, { status: 400 });
    }

    if (action.tool === "post") {
      const text = action.text.trim();
      if (!text || text.length > 1000) return Response.json({ error: "Post text must be 1–1000 characters." }, { status: 400 });
      await db.insert(posts).values({ authorId: viewer.id, body: text });
      return Response.json({ message: "Post published." });
    }

    const itemId = action.item_id || "";
    const match = action.tool === "like" ? /^p([1-9]\\d*)$/.exec(itemId) : /^c([1-9]\\d*)$/.exec(itemId);
    if (!match) return Response.json({ error: "Invalid source item." }, { status: 400 });
    const numericId = Number(match[1]);

    if (action.tool === "like") {
      const [target] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, numericId)).limit(1);
      if (!target) return Response.json({ error: "That post no longer exists." }, { status: 404 });
      await db.insert(likes).values({ postId: numericId, userId: viewer.id }).onConflictDoNothing();
      return Response.json({ message: "Like added." });
    }

    const [target] = await db.select({ id: replies.id, postId: replies.postId }).from(replies).where(eq(replies.id, numericId)).limit(1);
    if (!target) return Response.json({ error: "That comment no longer exists." }, { status: 404 });
    const [ownedPost] = await db.select({ id: posts.id }).from(posts).where(eq(posts.id, target.postId)).limit(1);
    if (!ownedPost) return Response.json({ error: "The original post no longer exists." }, { status: 404 });
    const { getPostById } = await import("@/lib/queries");
    const parent = await getPostById(target.postId, viewer.id);
    if (!parent || parent.author.id !== viewer.id) return Response.json({ error: "The agent can only reply to comments on your own posts." }, { status: 403 });
    const text = action.text.trim();
    if (!text || text.length > 1000) return Response.json({ error: "Reply text must be 1–1000 characters." }, { status: 400 });
    await db.insert(replies).values({ postId: target.postId, authorId: viewer.id, body: text });
    return Response.json({ message: "Reply published." });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Action failed." }, { status: 500 });
  }
}
