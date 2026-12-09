import { addBooking } from "@/lib/bookings";
import { getOwner, ownerOnly } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The owner adds a booking by hand: { customer, service, date: YYYY-MM-DD, time: HH:MM, note? } (Helsinki time). */
export async function POST(request: Request) {
  if (!(await getOwner())) return ownerOnly();
  const p = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const input = { customer: str(p?.customer, 60), service: str(p?.service, 100), date: str(p?.date, 10), time: str(p?.time, 5), note: str(p?.note, 300) };
  if (!input.customer || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^\d{2}:\d{2}$/.test(input.time)) {
    return Response.json({ error: "Need a customer name, a date and a time." }, { status: 400 });
  }
  const result = await addBooking(input);
  return "error" in result ? Response.json({ error: result.error }, { status: result.status }) : Response.json(result, { status: 201 });
}
