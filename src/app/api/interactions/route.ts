import { addIncoming } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";
import { SOURCES, isSource } from "@/lib/sources";

export const dynamic = "force-dynamic";

/**
 * Incoming comment, review or private message from a source: { source, author, text, rating? }.
 * rating: 1–5 stars, Google reviews only (mock: the real Google sync would deliver it). Stands in for a platform sync
 * (and is how demo comments are added). Bearer AGENT_TOKEN.
 */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const author = typeof p?.author === "string" ? p.author.trim().slice(0, 60) : "";
  const text = typeof p?.text === "string" ? p.text.trim().slice(0, 2000) : "";
  if (!isSource(p?.source) || !author || !text) {
    return Response.json({ error: `Need source (${SOURCES.map((s) => s.id).join("|")}), author, text` }, { status: 400 });
  }
  const rating = p.source === "google" && Number.isInteger(p.rating) && (p.rating as number) >= 1 && (p.rating as number) <= 5 ? (p.rating as number) : null;
  const row = await addIncoming({ source: p.source, author, text, rating });
  return row ? Response.json({ id: row.id }, { status: 201 }) : Response.json({ error: "No content for that source" }, { status: 404 });
}
