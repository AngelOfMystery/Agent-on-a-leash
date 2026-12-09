import { setBookingStatus } from "@/lib/bookings";
import { getOwner, ownerOnly } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const STATUS = { confirm: "confirmed", decline: "declined", cancel: "cancelled" } as const;

/** The owner decides on a booking: { action: "confirm" | "decline" | "cancel" } */
export async function POST(request: Request, { params }: Context) {
  if (!(await getOwner())) return ownerOnly();
  const id = Number((await params).id);
  const p = (await request.json().catch(() => null)) as { action?: unknown } | null;
  const status = STATUS[p?.action as keyof typeof STATUS];
  if (!Number.isInteger(id) || !status) return Response.json({ error: "Need { action: confirm|decline|cancel }" }, { status: 400 });
  const result = await setBookingStatus(id, status);
  return "error" in result ? Response.json({ error: result.error }, { status: result.status }) : Response.json(result);
}
