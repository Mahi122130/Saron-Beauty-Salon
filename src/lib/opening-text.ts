import type { AppLocale } from "@/i18n/routing";
import { ethiopianClock } from "./ethiopian-time";
import type { OpeningStatus } from "./opening";
import { clockTime, dayAndMonth, weekdayName } from "./time-text";

type Key = "timeWithLocal" | "dateWithLocal" | "open" | "opensToday" | "opensLater" | "opensOn" | "closed";
type Translate = (key: Key, values?: Record<string, string>) => string;

/** The status as a sentence. Amharic and Afaan Oromo add the Ethiopian time and date, with a label. */
export function openingText(status: OpeningStatus, locale: AppLocale, t: Translate) {
  const time = (minutes: number) => {
    const clock = clockTime(locale, minutes);
    return locale === "en" ? clock : t("timeWithLocal", { time: clock, local: ethiopianClock(minutes) });
  };
  switch (status.state) {
    case "open":
      return t("open", { time: time(status.until) });
    case "opensToday":
      return t("opensToday", { time: time(status.at) });
    case "opensLater":
      return t("opensLater", { weekday: weekdayName(locale, status.weekday), time: time(status.at) });
    case "opensOn": {
      const { gregorian, ethiopian } = dayAndMonth(locale, status.date);
      const date = locale === "en" ? gregorian : t("dateWithLocal", { date: gregorian, local: ethiopian });
      return t("opensOn", { date, time: time(status.at) });
    }
    case "closed":
      return t("closed");
  }
}
