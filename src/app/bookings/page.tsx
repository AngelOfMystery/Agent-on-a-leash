import { BookingActions, BookingForm } from "@/components/bookings";
import { OwnerLogin } from "@/components/owner-login";
import { Shell } from "@/components/shell";
import { upcomingBookings, type Booking } from "@/lib/bookings";
import { getOwner } from "@/lib/session";
import { fmtMinutes, openingHours, services, shopInfo, toLocal, WEEKDAYS } from "@/lib/shop";
import { sourceLabel } from "@/lib/sources";

export const dynamic = "force-dynamic";

function Row({ b, showDay = false }: { b: Booking; showDay?: boolean }) {
  const l = toLocal(b.startsAt);
  const end = toLocal(new Date(b.startsAt.getTime() + b.minutes * 60_000));
  return (
    <li className="flex flex-wrap items-center gap-3 border-t border-line py-2.5 first:border-t-0">
      <span className="w-24 shrink-0 font-display text-[15px]">
        {showDay && <span className="block text-[11px] font-sans font-semibold text-clay">{l.weekday.slice(0, 3)} {l.date.slice(5)}</span>}
        {l.time}–{end.time}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold">{b.customer} <span className="font-normal text-muted">· {b.service}</span></p>
        <p className="text-[11.5px] text-muted">
          {b.source === "owner" ? "Added by you" : `Asked on ${sourceLabel(b.source)}`}
          {b.note && ` · ${b.note}`}
        </p>
      </div>
      <BookingActions id={b.id} status={b.status} />
    </li>
  );
}

/** Page 3: the shop's appointments. Requests come from the agent reading messages; the owner confirms them. */
export default async function BookingsPage() {
  const owner = await getOwner();
  if (!owner) return <OwnerLogin />;

  const all = await upcomingBookings();
  const requests = all.filter((b) => b.status === "requested");
  const days = new Map<string, Booking[]>();
  for (const b of all.filter((b) => b.status === "confirmed")) {
    const l = toLocal(b.startsAt);
    const key = `${l.weekday} ${l.date}`;
    days.set(key, [...(days.get(key) ?? []), b]);
  }
  const doc = shopInfo();
  const hours = openingHours(doc);

  return (
    <Shell active="bookings" business={owner.name}>
      <h1 className="font-display text-3xl tracking-tight">Bookings</h1>
      <p className="mt-1 text-[13px] text-muted">
        When a customer asks to book in a message, the agent proposes a free slot here and in the inbox. Nothing is booked until you confirm.
      </p>

      <section className="mt-5 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Waiting for you</p>
        <h2 className="mt-1 font-display text-xl">Requests</h2>
        {requests.length === 0 ? <p className="mt-2 text-sm text-muted">No open requests.</p> : (
          <ul className="mt-2">{requests.map((b) => <Row key={b.id} b={b} showDay />)}</ul>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Confirmed</p>
        <h2 className="mt-1 font-display text-xl">Upcoming</h2>
        {days.size === 0 && <p className="mt-2 text-sm text-muted">No upcoming bookings.</p>}
        {[...days].map(([day, list]) => (
          <div key={day} className="mt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-moss">{day}</p>
            <ul>{list.map((b) => <Row key={b.id} b={b} />)}</ul>
          </div>
        ))}
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">By hand</p>
        <h2 className="mt-1 font-display text-xl">Add a booking</h2>
        <BookingForm services={services(doc)} today={toLocal(new Date()).date} />
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">From shop_info.md</p>
        <h2 className="mt-1 font-display text-xl">Opening hours</h2>
        <p className="mt-2 text-[12.5px] text-muted">
          {WEEKDAYS.map((d) => `${d.slice(0, 3)} ${hours[d] ? `${fmtMinutes(hours[d].open)}–${fmtMinutes(hours[d].close)}` : "closed"}`).join(" · ")}
        </p>
        <p className="mt-1 text-[11.5px] text-muted">Edit shop_info.md to change hours, services or prices; the agents and bookings follow it.</p>
      </section>
    </Shell>
  );
}
