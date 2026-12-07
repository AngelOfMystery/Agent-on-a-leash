import { decideSuggestion } from "@/lib/suggestions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Human decision: { confirm: boolean, body?: string } */
export async function POST(request: Request, { params }: Context) {
  const id = Number((await params).id);
  const p = (await request.json().catch(() => null)) as { confirm?: unknown; body?: unknown } | null;
  if (!Number.isInteger(id) || typeof p?.confirm !== "boolean") {
    return Response.json({ error: "Need { confirm: boolean }" }, { status: 400 });
  }
  const viewer = await getCurrentUser();
  const result = await decideSuggestion(id, viewer.id, p.confirm, typeof p.body === "string" ? p.body : undefined);
  return Response.json(result, { status: result.status });
}
