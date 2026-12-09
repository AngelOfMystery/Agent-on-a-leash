import { decideSuggestion } from "@/lib/suggestions";
import { getOwner, ownerOnly } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Owner decision on a suggestion: { confirm: boolean, body?: string } */
export async function POST(request: Request, { params }: Context) {
  const owner = await getOwner();
  if (!owner) return ownerOnly();
  const id = Number((await params).id);
  const p = (await request.json().catch(() => null)) as { confirm?: unknown; body?: unknown } | null;
  if (!Number.isInteger(id) || typeof p?.confirm !== "boolean") {
    return Response.json({ error: "Need { confirm: boolean }" }, { status: 400 });
  }
  const result = await decideSuggestion(id, owner.id, p.confirm, typeof p.body === "string" ? p.body : undefined);
  return Response.json(result, { status: result.status });
}
