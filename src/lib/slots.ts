import { openPeriods, type Closure, type DayHours } from "./opening";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OFFSET = 3 * 60 * MINUTE; // Addis Ababa is UTC+3 all year

/** The calendar day in Addis Ababa, such as "2027-01-05". */
export const addisDate = (time: Date) => new Date(time.getTime() + OFFSET).toISOString().slice(0, 10);

/** The moment a number of minutes after midnight in Addis Ababa on that day. */
export const addisTime = (date: string, minutes = 0) => new Date(Date.parse(`${date}T00:00:00+03:00`) + minutes * MINUTE);

export const addDays = (date: string, days: number) => addisDate(new Date(addisTime(date).getTime() + days * DAY));

/** False for texts such as "2027-02-31", which JavaScript would otherwise move to March or refuse with an error. */
export function isCalendarDate(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = addisTime(text);
  return !Number.isNaN(time.getTime()) && addisDate(time) === text;
}

/** Minutes from midnight as "08:30", the form used in web addresses, and back. */
export const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export function fromClock(text: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export type DayPart = "morning" | "afternoon" | "evening";
export const DAY_PARTS: readonly DayPart[] = ["morning", "afternoon", "evening"];
export const dayPart = (minutes: number): DayPart => (minutes < 12 * 60 ? "morning" : minutes < 17 * 60 ? "afternoon" : "evening");

/**
 * The start times, in minutes from midnight, at which one stylist can do a visit on one day. The whole visit
 * must fit inside the salon's hours and the stylist's shift, clear of closures, time off and other visits.
 */
export function freeStarts(day: {
  date: string;
  hours: readonly DayHours[];
  shifts: readonly { weekday: number; startMin: number; endMin: number }[];
  /** Salon closures, the stylist's time off and the stylist's other visits. */
  busy: readonly Closure[];
  durationMin: number;
  stepMin: number;
  earliest: Date;
}) {
  const midnight = addisTime(day.date);
  const weekday = new Date(midnight.getTime() + OFFSET).getUTCDay();
  const opens = day.hours.find((h) => h.weekday === weekday)?.openMin;
  if (opens === undefined) return [];
  const notBefore = (day.earliest.getTime() - midnight.getTime()) / MINUTE;
  const starts = new Set<number>();
  for (const { from, to } of openPeriods(day.hours, day.busy, midnight).periods) {
    for (const shift of day.shifts.filter((s) => s.weekday === weekday)) {
      const first = Math.max(from, shift.startMin, notBefore);
      const last = Math.min(to, shift.endMin) - day.durationMin;
      // Times count from opening, so they stay regular however the day is broken up.
      for (let m = opens + Math.max(0, Math.ceil((first - opens) / day.stepMin)) * day.stepMin; m <= last; m += day.stepMin) starts.add(m);
    }
  }
  return [...starts].sort((a, b) => a - b);
}

/** Whether a visit lies inside the salon's hours and one of the stylist's shifts on its day. */
export function fitsHours(
  visit: { startsAt: Date; endsAt: Date },
  hours: readonly DayHours[],
  shifts: readonly { weekday: number; startMin: number; endMin: number }[],
) {
  const midnight = addisTime(addisDate(visit.startsAt)).getTime();
  const [from, to] = [(visit.startsAt.getTime() - midnight) / MINUTE, (visit.endsAt.getTime() - midnight) / MINUTE];
  const weekday = new Date(midnight + OFFSET).getUTCDay();
  return (
    hours.some((h) => h.weekday === weekday && h.openMin <= from && to <= h.closeMin) &&
    shifts.some((s) => s.weekday === weekday && s.startMin <= from && to <= s.endMin)
  );
}
