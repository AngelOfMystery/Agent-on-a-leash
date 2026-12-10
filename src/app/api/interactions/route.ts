import { addIncoming, parseIncoming } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Incoming comment, review or private message from a source: { source, author, text, rating? }.
 * rating: 1–5 stars, Google reviews only (mock: the real Google sync would deliver it). Stands in for a platform sync
 * (and is how demo comments are added). Bearer AGENT_TOKEN.
 */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const input = parseIncoming((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (typeof input === "string") return Response.json({ error: input }, { status: 400 });
  const row = await addIncoming(input);
  return row ? Response.json({ id: row.id }, { status: 201 }) : Response.json({ error: "No content for that source" }, { status: 404 });
}
