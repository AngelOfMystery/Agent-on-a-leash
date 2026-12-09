import { REPLY_MAX } from "@/lib/types";
import { ownerAct } from "@/lib/inbox";
import { getOwner, ownerOnly } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** The owner acting by hand: { action: "like" | "unlike" | "reply", body? } */
export async function POST(request: Request, { params }: Context) {
  if (!(await getOwner())) return ownerOnly();
  const id = Number((await params).id);
  const p = (await request.json().catch(() => null)) as { action?: unknown; body?: unknown } | null;
  const action = p?.action;
  const body = typeof p?.body === "string" ? p.body.trim() : "";
  if (!Number.isInteger(id) || (action !== "like" && action !== "unlike" && action !== "reply")) {
    return Response.json({ error: "Need { action: like|unlike|reply }" }, { status: 400 });
  }
  if (action === "reply" && (!body || body.length > REPLY_MAX)) {
    return Response.json({ error: `A reply needs 1–${REPLY_MAX} characters.` }, { status: 400 });
  }
  return (await ownerAct(id, action, body))
    ? Response.json({ ok: true })
    : Response.json({ error: "Unknown comment" }, { status: 404 });
}
