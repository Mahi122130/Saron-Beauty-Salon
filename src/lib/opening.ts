export type DayHours = { weekday: number; openMin: number; closeMin: number };
export type Closure = { startsAt: Date; endsAt: Date };
export type OpeningStatus =
  | { state: "open"; until: number }
  | { state: "opensToday"; at: number }
  | { state: "opensLater"; weekday: number; at: number }
  | { state: "opensOn"; date: Date; at: number }
  | { state: "closed" };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OFFSET = 3 * 60 * MINUTE; // Addis Ababa is UTC+3 all year
const LOOK_AHEAD_DAYS = 90;

/** The weekday (0 is Sunday) and minutes since midnight in Addis Ababa. */
export function addisNow(now: Date) {
  const local = new Date(now.getTime() + OFFSET);
  return { weekday: local.getUTCDay(), minutes: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/** When the salon is open on one day: its hours, less any closures. In minutes since that day's midnight. */
export function openPeriods(hours: readonly DayHours[], closures: readonly Closure[], now: Date, daysAhead = 0) {
  const midnight = Math.floor((now.getTime() + OFFSET) / DAY + daysAhead) * DAY - OFFSET;
  const day = hours.find((h) => h.weekday === addisNow(new Date(midnight)).weekday);
  let periods = day ? [{ from: day.openMin, to: day.closeMin }] : [];
  for (const { startsAt, endsAt } of closures) {
    const start = (startsAt.getTime() - midnight) / MINUTE;
    const end = (endsAt.getTime() - midnight) / MINUTE;
    periods = periods
      .flatMap(({ from, to }) => [
        { from, to: Math.min(to, start) },
        { from: Math.max(from, end), to },
      ])
      .filter(({ from, to }) => from < to);
  }
  return { midnight: new Date(midnight), periods };
}

export function openingStatus(hours: readonly DayHours[], closures: readonly Closure[], now: Date): OpeningStatus {
  for (let ahead = 0; ahead <= LOOK_AHEAD_DAYS; ahead++) {
    const { midnight, periods } = openPeriods(hours, closures, now, ahead);
    const minutes = (now.getTime() - midnight.getTime()) / MINUTE;
    const next = periods.find(({ to }) => minutes < to);
    if (!next) continue;
    if (minutes >= next.from) return { state: "open", until: next.to };
    if (ahead === 0) return { state: "opensToday", at: next.from };
    // From a week ahead, the name of the day alone would be misread as this week.
    if (ahead < 7) return { state: "opensLater", weekday: addisNow(midnight).weekday, at: next.from };
    return { state: "opensOn", date: midnight, at: next.from };
  }
  return { state: "closed" };
}

/** The week from Monday, with neighbouring days that have the same hours taken together. */
export function weekInShort(hours: readonly DayHours[]) {
  const groups: { first: number; last: number; open: { from: number; to: number } | null }[] = [];
  for (const weekday of [1, 2, 3, 4, 5, 6, 0]) {
    const day = hours.find((h) => h.weekday === weekday);
    const open = day ? { from: day.openMin, to: day.closeMin } : null;
    const previous = groups.at(-1);
    if (previous && previous.open?.from === open?.from && previous.open?.to === open?.to) previous.last = weekday;
    else groups.push({ first: weekday, last: weekday, open });
  }
  return groups;
}

/** The next moment at which the page would read differently: the salon opens or closes, or a new day starts. */
export function nextChange(hours: readonly DayHours[], closures: readonly Closure[], now: Date): Date {
  const { midnight, periods } = openPeriods(hours, closures, now);
  const minutes = (now.getTime() - midnight.getTime()) / MINUTE;
  const next = Math.min(...periods.flatMap(({ from, to }) => [from, to]).filter((m) => m > minutes), DAY / MINUTE);
  return new Date(midnight.getTime() + next * MINUTE);
}
