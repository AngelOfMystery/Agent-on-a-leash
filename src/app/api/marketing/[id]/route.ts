import { decidePost } from "@/lib/marketing";
import { getOwner, ownerOnly } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** The owner decides on a draft: { publish: boolean, body?: edited text }. Dismiss also withdraws a request. */
export async function POST(request: Request, { params }: Context) {
  if (!(await getOwner())) return ownerOnly();
  const id = Number((await params).id);
  const p = (await request.json().catch(() => null)) as { publish?: unknown; body?: unknown } | null;
  if (!Number.isInteger(id) || typeof p?.publish !== "boolean") return Response.json({ error: "Need { publish: true|false }" }, { status: 400 });
  const result = await decidePost(id, p.publish, typeof p.body === "string" ? p.body : undefined);
  return "error" in result ? Response.json({ error: result.error }, { status: result.status }) : Response.json(result);
}
