import { agentCalendar } from "@/lib/bookings";
import { getAgentQueue } from "@/lib/inbox";
import { agentAuthorized } from "@/lib/session";

export const dynamic = "force-dynamic";

/** For agent/main.py: comments, reviews and messages with no suggestion yet, plus the free booking slots. */
export async function GET(request: Request) {
  if (!agentAuthorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ items: await getAgentQueue(), calendar: await agentCalendar() });
}
