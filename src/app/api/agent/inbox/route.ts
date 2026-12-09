import { getAgentQueue } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** For agent/main.py: comments on the business's content that have no suggestion yet. */
export async function GET(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ items: await getAgentQueue() });
}
