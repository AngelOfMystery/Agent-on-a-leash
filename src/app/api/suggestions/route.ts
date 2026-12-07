import { createSuggestion } from "@/lib/suggestions";

export const dynamic = "force-dynamic";

/** Called by the agent pipeline (agent/main.py). Set AGENT_TOKEN to require a bearer token. */
export async function POST(request: Request) {
  const token = process.env.AGENT_TOKEN;
  if (token && request.headers.get("authorization") !== `Bearer ${token}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const replyId = Number(p?.replyId);
  const action = p?.action;
  const decision = p?.decision;
  if (!Number.isInteger(replyId) || (action !== "like" && action !== "reply")
      || !["allow", "ask", "block"].includes(String(decision))) {
    return Response.json({ error: "Need replyId, action like|reply, decision allow|ask|block" }, { status: 400 });
  }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const row = await createSuggestion({
    replyId,
    action,
    decision: String(decision),
    body: str(p?.body, 280),
    reason: str(p?.reason, 300),
    rule: str(p?.rule, 60),
  });
  return Response.json({ suggestion: row }, { status: row ? 201 : 200 });
}
