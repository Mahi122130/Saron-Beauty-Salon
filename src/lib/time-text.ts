import type { AppLocale } from "@/i18n/routing";
import { ethiopianClock } from "./ethiopian-time";

// 4 January 2026 was a Sunday, so weekday 0 lands on Sunday. The date only supplies names and times.
const sample = (weekday: number, minutes = 0) => new Date(Date.UTC(2026, 0, 4 + weekday, 0, minutes));

/** A time such as "8:30 AM". Takes minutes from midnight. */
export function clockTime(locale: AppLocale, minutes: number) {
  // The Afaan Oromo data in browsers uses the little-known "WD" and "WB", so it gets AM and PM.
  return new Intl.DateTimeFormat(locale === "om" ? "en" : locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(sample(0, minutes));
}

export function weekdayName(locale: AppLocale, weekday: number) {
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(sample(weekday));
}

/** A day such as "Saturday, January 9", and the same day in the Ethiopian calendar. */
export function dayAndMonth(locale: AppLocale, date: Date) {
  const options = { day: "numeric", month: "long", timeZone: "Africa/Addis_Ababa" } as const;
  return {
    gregorian: new Intl.DateTimeFormat(locale, { ...options, weekday: "long" }).format(date),
    ethiopian: new Intl.DateTimeFormat(`${locale}-u-ca-ethiopic`, options).format(date),
  };
}

type Translate = (key: "timeWithLocal" | "dateWithLocal", values: Record<string, string>) => string;

/** A time from minutes after midnight. Amharic and Afaan Oromo add the Ethiopian time, with a label. */
export function timeText(locale: AppLocale, minutes: number, t: Translate) {
  const time = clockTime(locale, minutes);
  return locale === "en" ? time : t("timeWithLocal", { time, local: ethiopianClock(minutes) });
}

/** A day. Amharic and Afaan Oromo add the Ethiopian date, with a label. */
export function dateText(locale: AppLocale, date: Date, t: Translate) {
  const { gregorian, ethiopian } = dayAndMonth(locale, date);
  return locale === "en" ? gregorian : t("dateWithLocal", { date: gregorian, local: ethiopian });
}

/** The short form for a list of days: "Tue", "Jan 5" and the Ethiopian date. */
export function shortDay(locale: AppLocale, date: Date) {
  const timeZone = "Africa/Addis_Ababa";
  const options = { day: "numeric", month: "short", timeZone } as const;
  return {
    weekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone }).format(date),
    gregorian: new Intl.DateTimeFormat(locale, options).format(date),
    ethiopian: new Intl.DateTimeFormat(`${locale}-u-ca-ethiopic`, options).format(date),
  };
}
