import { draftFailed } from "@/lib/marketing";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The marketing agent got no usable draft for an owner request: { requestId }. */
export async function POST(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = (await request.json().catch(() => null)) as { requestId?: unknown } | null;
  const id = Number(p?.requestId);
  if (!Number.isInteger(id)) return Response.json({ error: "Need requestId" }, { status: 400 });
  const failures = await draftFailed(id);
  return failures === null ? Response.json({ error: "No open request with that id." }, { status: 404 }) : Response.json({ failures });
}
