import { listSuggestionsForPost } from "@/lib/suggestions";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const postId = Number((await params).id);
  if (!Number.isInteger(postId) || postId <= 0) return Response.json({ error: "Unknown post" }, { status: 400 });
  return Response.json({ items: await listSuggestionsForPost(postId) });
}
