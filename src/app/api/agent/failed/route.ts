import { agentFailed } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** For agent/main.py: { replyId } got no usable answer this tick. After AGENT_MAX_TRIES the item goes to the owner. */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const replyId = Number(p?.replyId);
  if (!Number.isInteger(replyId)) return Response.json({ error: "Need replyId" }, { status: 400 });
  const failures = await agentFailed(replyId);
  return failures === null ? Response.json({ error: "No such item" }, { status: 404 }) : Response.json({ failures });
}
