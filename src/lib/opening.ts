export type DayHours = { weekday: number; openMin: number; closeMin: number };
export type OpeningStatus =
  | { state: "open"; until: number }
  | { state: "opensToday"; at: number }
  | { state: "opensLater"; weekday: number; at: number }
  | { state: "closed" };

const OFFSET_MIN = 3 * 60; // Addis Ababa is UTC+3 all year

/** The weekday (0 is Sunday) and minutes since midnight in Addis Ababa. */
export function addisNow(now: Date) {
  const local = new Date(now.getTime() + OFFSET_MIN * 60_000);
  return { weekday: local.getUTCDay(), minutes: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

export function openingStatus(hours: readonly DayHours[], now: Date): OpeningStatus {
  const { weekday, minutes } = addisNow(now);
  const today = hours.find((h) => h.weekday === weekday);
  if (today && minutes < today.openMin) return { state: "opensToday", at: today.openMin };
  if (today && minutes < today.closeMin) return { state: "open", until: today.closeMin };
  for (let ahead = 1; ahead <= 7; ahead++) {
    const next = hours.find((h) => h.weekday === (weekday + ahead) % 7);
    if (next) return { state: "opensLater", weekday: next.weekday, at: next.openMin };
  }
  return { state: "closed" };
}
