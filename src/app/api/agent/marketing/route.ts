import { isChannel, marketingQueue, POST_MAX, saveDraft } from "@/lib/marketing";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** For agent/marketing.py: owner requests and channels due a post, with the context to write them. */
export async function GET(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await marketingQueue());
}

/** A draft from the marketing agent: { channel, body, reason, rule, requestId? }. It always waits for the owner. */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const body = str(p?.body, POST_MAX);
  const requestId = p?.requestId == null ? undefined : Number(p.requestId);
  if (!isChannel(p?.channel) || !body || (requestId !== undefined && !Number.isInteger(requestId))) {
    return Response.json({ error: "Need channel instagram|facebook|google and body" }, { status: 400 });
  }
  const result = await saveDraft({ channel: p.channel, body, reason: str(p?.reason, 300), rule: str(p?.rule, 60), requestId });
  return "error" in result ? Response.json({ error: result.error }, { status: result.status }) : Response.json(result, { status: 201 });
}
