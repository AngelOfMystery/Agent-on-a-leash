import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * shop_info.md is the one place for the shop's facts: both agents read the whole document,
 * and the booking system reads its Opening hours and Services tables. Read on every call so
 * the owner's edits apply without a restart.
 */
export const TIMEZONE = "Europe/Helsinki";
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export type Service = { name: string; minutes: number; price: string };
export type Hours = Record<string, { open: number; close: number } | null>; // minutes after midnight; null = closed

export function shopInfo(): string {
  return readFileSync(path.join(process.cwd(), "shop_info.md"), "utf8");
}

/** Rows of the first markdown table under `## <heading>`, header and separator skipped. */
function table(doc: string, heading: string): string[][] {
  const section = doc.split(/^## /m).find((s) => s.toLowerCase().startsWith(heading.toLowerCase())) ?? "";
  const rows = section.split("\n").filter((l) => l.trim().startsWith("|"));
  return rows.slice(2).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function services(doc = shopInfo()): Service[] {
  return table(doc, "Services").map(([name, minutes, price]) => ({ name, minutes: Number(minutes), price }))
    .filter((s) => s.name && s.minutes > 0);
}

export function openingHours(doc = shopInfo()): Hours {
  const hours: Hours = Object.fromEntries(WEEKDAYS.map((d) => [d, null]));
  for (const [day, value] of table(doc, "Opening hours")) {
    const m = value?.match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
    if (day in hours && m) hours[day] = { open: toMinutes(m[1]), close: toMinutes(m[2]) };
  }
  return hours;
}

export function findService(name: string, list = services()): Service | undefined {
  const n = name.trim().toLowerCase();
  return list.find((s) => s.name.toLowerCase() === n);
}

/** A moment as Helsinki wall-clock time. */
export function toLocal(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIMEZONE, weekday: "long", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  const time = `${p.hour}:${p.minute}`;
  return { date: `${p.year}-${p.month}-${p.day}`, time, weekday: p.weekday, minutes: toMinutes(time) };
}

/** Helsinki wall-clock date ("2026-12-11") and time ("14:00") to a moment. */
export function fromLocal(date: string, time: string): Date {
  const guess = new Date(`${date}T${time}:00Z`);
  const shown = toLocal(guess);
  const offset = Date.parse(`${shown.date}T${shown.time}:00Z`) - guess.getTime();
  return new Date(guess.getTime() - offset);
}

export const fmtMinutes = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type Busy = { startsAt: Date; minutes: number };

/** Why a slot cannot be booked, or null if it can. Owners may book outside opening hours. */
export function slotProblem(start: Date, minutes: number, busy: Busy[], opts: { checkHours: boolean }): string | null {
  if (Number.isNaN(start.getTime())) return "unreadable time";
  if (start.getTime() < Date.now()) return "that time has passed";
  const end = start.getTime() + minutes * 60_000;
  if (opts.checkHours) {
    const local = toLocal(start);
    const hours = openingHours()[local.weekday];
    if (!hours) return `we are closed on ${local.weekday}s`;
    if (local.minutes < hours.open || local.minutes + minutes > hours.close) {
      return `outside opening hours (${local.weekday} ${fmtMinutes(hours.open)}–${fmtMinutes(hours.close)})`;
    }
  }
  const clash = busy.find((b) => start.getTime() < b.startsAt.getTime() + b.minutes * 60_000 && end > b.startsAt.getTime());
  return clash ? `overlaps another booking at ${toLocal(clash.startsAt).time}` : null;
}

/** Free time per open day for the next `days` days, for the agent to offer slots from. */
export function freeWindows(busy: Busy[], days = 14, now = new Date()) {
  const hours = openingHours();
  const today = toLocal(now);
  const out: { date: string; weekday: string; free: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const day = toLocal(new Date(fromLocal(today.date, "12:00").getTime() + i * 86_400_000));
    const h = hours[day.weekday];
    if (!h) continue;
    let from = i === 0 ? Math.max(h.open, Math.ceil((today.minutes + 1) / 15) * 15) : h.open;
    const taken = busy
      .map((b) => ({ l: toLocal(b.startsAt), minutes: b.minutes }))
      .filter((b) => b.l.date === day.date)
      .map((b) => [b.l.minutes, b.l.minutes + b.minutes] as const)
      .sort((a, b) => a[0] - b[0]);
    const free: string[] = [];
    for (const [s, e] of taken) {
      const until = Math.min(s, h.close);
      if (until > from) free.push(`${fmtMinutes(from)}–${fmtMinutes(until)}`);
      from = Math.max(from, e);
    }
    if (from < h.close) free.push(`${fmtMinutes(from)}–${fmtMinutes(h.close)}`);
    if (free.length) out.push({ date: day.date, weekday: day.weekday, free });
  }
  return out;
}
