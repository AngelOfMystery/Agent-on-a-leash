import { addIncoming, parseIncoming } from "@/lib/inbox";

export const dynamic = "force-dynamic";

/** Per-IP limit for the open form (in memory: one server). Every message costs the agent an LLM pass. */
const LIMIT = 10;
const WINDOW_MS = 60_000;
const recent = new Map<string, number[]>();

function allowed(ip: string): boolean {
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= LIMIT) return false;
  times.push(now);
  recent.set(ip, times);
  if (recent.size > 5000) recent.clear();
  return true;
}

/** Public: the /send page posts audience messages here, as if a platform had synced them. No login. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  if (!allowed(ip)) return Response.json({ error: "Too many messages. Wait a minute and try again." }, { status: 429 });
  const input = parseIncoming((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (typeof input === "string") return Response.json({ error: "Pick a platform and fill in your name and message." }, { status: 400 });
  const row = await addIncoming(input);
  return row ? Response.json({ ok: true }, { status: 201 }) : Response.json({ error: "That platform isn't available right now." }, { status: 404 });
}
