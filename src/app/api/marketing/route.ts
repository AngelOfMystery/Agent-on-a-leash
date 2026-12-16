import { isChannel, requestPost } from "@/lib/marketing";
import { getOwner, ownerOnly } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The owner asks the marketing agent for a post: { channel, idea }. */
export async function POST(request: Request) {
  if (!(await getOwner())) return ownerOnly();
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const idea = typeof p?.idea === "string" ? p.idea.trim().slice(0, 300) : "";
  if (!isChannel(p?.channel) || !idea) return Response.json({ error: "Pick a channel and describe the post." }, { status: 400 });
  return Response.json({ post: await requestPost(p.channel, idea) }, { status: 201 });
}
