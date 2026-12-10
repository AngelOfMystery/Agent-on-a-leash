import { agentCalendar } from "@/lib/bookings";
import { getAgentQueue, styleExamples } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * For agent/main.py: comments, reviews and messages the agent has not read yet (no labels), the free booking slots,
 * and replies the owner sent, as style examples for the items that still need actions.
 */
export async function GET(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const items = await getAgentQueue();
  const kinds = [...new Set(items.filter((i) => !i.classifyOnly).map((i) => i.kind))];
  return Response.json({ items, calendar: await agentCalendar(), examples: await styleExamples(kinds) });
}
