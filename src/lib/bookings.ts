import { and, asc, eq, gte, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { bookings, suggestions } from "@/db/schema";
import { findService, freeWindows, fromLocal, slotProblem, toLocal } from "@/lib/shop";

export type Booking = typeof bookings.$inferSelect;
type Result = { error: string; status: number } | { booking: Booking };

const LOCAL = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/;

/** Confirmed bookings from today on: these hold their slot. Requests do not. */
async function busy(except?: number) {
  const since = fromLocal(toLocal(new Date()).date, "00:00");
  return db.select().from(bookings).where(and(
    eq(bookings.status, "confirmed"),
    gte(bookings.startsAt, since),
    except ? ne(bookings.id, except) : undefined,
  ));
}

/** Requests and confirmed bookings from today on, soonest first. */
export async function upcomingBookings() {
  const since = fromLocal(toLocal(new Date()).date, "00:00");
  return db.select().from(bookings)
    .where(and(inArray(bookings.status, ["requested", "confirmed"]), gte(bookings.startsAt, since)))
    .orderBy(asc(bookings.startsAt));
}

/** What the agent needs to offer and propose times. */
export async function agentCalendar() {
  const now = toLocal(new Date());
  return { now: `${now.weekday} ${now.date} ${now.time}`, timezone: "Europe/Helsinki", free: freeWindows(await busy()) };
}

/** The agent read a booking request in a message. It waits as "requested" until the owner decides. */
export async function requestBooking(input: { replyId: number; source: string; customer: string; service: string; start: string }): Promise<Result> {
  const service = findService(input.service);
  if (!service) return { error: `Unknown service "${input.service}"; use a name from shop_info.md`, status: 400 };
  const m = input.start.match(LOCAL);
  if (!m) return { error: "start must be Helsinki time as YYYY-MM-DDTHH:MM", status: 400 };
  const startsAt = fromLocal(m[1], m[2]);
  const problem = slotProblem(startsAt, service.minutes, await busy(), { checkHours: true });
  if (problem) return { error: `Cannot request that slot: ${problem}`, status: 409 };
  const [booking] = await db.insert(bookings).values({
    customer: input.customer || "Customer", service: service.name, minutes: service.minutes, startsAt,
    status: "requested", source: input.source, replyId: input.replyId,
  }).onConflictDoNothing().returning();
  return booking ? { booking } : { error: "This message already has a booking request", status: 409 };
}

/** The owner adds a booking by hand. Confirmed at once; it only has to avoid other bookings. */
export async function addBooking(input: { customer: string; service: string; date: string; time: string; note: string }): Promise<Result> {
  const service = findService(input.service);
  if (!service) return { error: "Pick a service from the list.", status: 400 };
  const startsAt = fromLocal(input.date, input.time);
  const problem = slotProblem(startsAt, service.minutes, await busy(), { checkHours: false });
  if (problem) return { error: `Cannot book: ${problem}.`, status: 409 };
  const [booking] = await db.insert(bookings).values({
    customer: input.customer, service: service.name, minutes: service.minutes, startsAt, note: input.note,
  }).returning();
  return { booking };
}

const NEXT: Record<string, { from: string; suggestion: string }> = {
  confirmed: { from: "requested", suggestion: "done" },
  declined: { from: "requested", suggestion: "dismissed" },
  cancelled: { from: "confirmed", suggestion: "dismissed" },
};

/** Confirm or decline a request, or cancel a confirmed booking. Settles the agent's matching suggestion. */
export async function setBookingStatus(id: number, status: "confirmed" | "declined" | "cancelled"): Promise<Result> {
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, id));
  if (!booking) return { error: "Unknown booking", status: 404 };
  if (booking.status !== NEXT[status].from) return { error: `This booking is ${booking.status}.`, status: 409 };
  if (status === "confirmed") {
    const problem = slotProblem(booking.startsAt, booking.minutes, await busy(id), { checkHours: false });
    if (problem) return { error: `Cannot confirm: ${problem}.`, status: 409 };
  }
  const [updated] = await db.update(bookings).set({ status })
    .where(and(eq(bookings.id, id), eq(bookings.status, booking.status))).returning();
  if (!updated) return { error: "Already changed", status: 409 };
  if (booking.replyId) {
    await db.update(suggestions).set({ status: NEXT[status].suggestion }).where(and(
      eq(suggestions.replyId, booking.replyId), eq(suggestions.action, "book"), eq(suggestions.status, "pending"),
    ));
  }
  return { booking: updated };
}

export async function bookingForReply(replyId: number) {
  const [booking] = await db.select().from(bookings).where(eq(bookings.replyId, replyId));
  return booking ?? null;
}

export function describeBooking(b: { service: string; minutes: number; startsAt: Date; customer: string }) {
  const l = toLocal(b.startsAt);
  return `${b.service} (${b.minutes} min) · ${l.weekday} ${l.date} ${l.time} · for ${b.customer}`;
}
