"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/components/inbox";
import { useToast } from "@/components/toast";

function useAct() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function act(url: string, body: unknown, done: string) {
    setBusy(true);
    const error = await post(url, body);
    setBusy(false);
    toast(error ?? done, error ? "error" : "success");
    if (!error) router.refresh();
    return !error;
  }
  return { busy, act };
}

/** Confirm / decline a request, or cancel a confirmed booking. */
export function BookingActions({ id, status }: { id: number; status: string }) {
  const { busy, act } = useAct();
  const button = "h-7 rounded-full px-3 text-[12px] font-semibold disabled:opacity-50";
  if (status === "requested") {
    return (
      <div className="flex gap-1.5">
        <button type="button" disabled={busy} onClick={() => void act(`/api/bookings/${id}`, { action: "confirm" }, "Booking confirmed.")} className={`${button} bg-moss text-shell`}>✓ Confirm</button>
        <button type="button" disabled={busy} onClick={() => void act(`/api/bookings/${id}`, { action: "decline" }, "Request declined.")} className={`${button} text-muted hover:bg-paper hover:text-ink`}>Decline</button>
      </div>
    );
  }
  return (
    <button type="button" disabled={busy} onClick={() => { if (confirm("Cancel this booking?")) void act(`/api/bookings/${id}`, { action: "cancel" }, "Booking cancelled."); }} className={`${button} text-muted hover:bg-paper hover:text-ink`}>
      Cancel
    </button>
  );
}

/** Add a booking by hand, e.g. after a phone call. */
export function BookingForm({ services, today }: { services: { name: string; minutes: number; price: string }[]; today: string }) {
  const { busy, act } = useAct();
  const empty = { customer: "", service: services[0]?.name ?? "", date: today, time: "10:00", note: "" };
  const [form, setForm] = useState(empty);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });
  const field = "h-9 rounded-xl border border-line bg-shell px-3 text-[13px] outline-none focus:border-moss/40";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await act("/api/bookings", form, "Booking added.")) setForm(empty);
  }

  return (
    <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-2">
      <input required value={form.customer} onChange={set("customer")} placeholder="Customer name" maxLength={60} className={field} />
      <select value={form.service} onChange={set("service")} className={field}>
        {services.map((s) => <option key={s.name} value={s.name}>{s.name} · {s.minutes} min · {s.price}</option>)}
      </select>
      <input required type="date" value={form.date} min={today} onChange={set("date")} className={field} />
      <input required type="time" value={form.time} step={900} onChange={set("time")} className={field} />
      <input value={form.note} onChange={set("note")} placeholder="Note (phone number, wishes…)" maxLength={300} className={`${field} sm:col-span-2`} />
      <button type="submit" disabled={busy || !form.customer.trim()} className="h-9 rounded-full bg-moss px-4 text-[13px] font-semibold text-shell disabled:opacity-50 sm:col-span-2 sm:justify-self-start">
        Add booking
      </button>
    </form>
  );
}
