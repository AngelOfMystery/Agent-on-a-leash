import { REPLY_MAX } from "@/lib/types";
import { createSuggestion } from "@/lib/suggestions";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Called by the agent pipeline (agent/main.py). */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const replyId = Number(p?.replyId);
  const action = p?.action;
  const decision = p?.decision;
  if (!Number.isInteger(replyId) || (action !== "like" && action !== "reply" && action !== "book")
      || (decision !== "allow" && decision !== "ask")) {
    return Response.json({ error: "Need replyId, action like|reply|book, decision allow|ask" }, { status: 400 });
  }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const b = p?.booking as Record<string, unknown> | undefined;
  const result = await createSuggestion({
    replyId,
    action,
    decision: String(decision),
    body: str(p?.body, REPLY_MAX),
    reason: str(p?.reason, 300),
    rule: str(p?.rule, 60),
    booking: action === "book" && b ? { service: str(b.service, 100), start: str(b.start, 16), customer: str(b.customer, 60) } : undefined,
  });
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json(result, { status: result.suggestion ? 201 : 200 });
}
