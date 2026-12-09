import { isSentiment, isTopic, SENTIMENTS } from "@/lib/feedback";
import { classify } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** For agent/main.py: { replyId, sentiment, topic } for one item. Marks it read; feeds the dashboard and the Spam badge. */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const replyId = Number(p?.replyId);
  if (!Number.isInteger(replyId) || !isSentiment(p?.sentiment)) {
    return Response.json({ error: `Need replyId, sentiment ${SENTIMENTS.join("|")}` }, { status: 400 });
  }
  const ok = await classify(replyId, p.sentiment, isTopic(p?.topic) ? p.topic : "other");
  return ok ? Response.json({ ok: true }) : Response.json({ error: "No such item" }, { status: 404 });
}
