import type { AppLocale } from "@/i18n/routing";
import type { OpeningStatus } from "./opening";
import { dateText, timeText, weekdayName } from "./time-text";

type Key = "timeWithLocal" | "dateWithLocal" | "open" | "opensToday" | "opensLater" | "opensOn" | "closed";
type Translate = (key: Key, values?: Record<string, string>) => string;

/** The status as a sentence. Amharic and Afaan Oromo add the Ethiopian time and date, with a label. */
export function openingText(status: OpeningStatus, locale: AppLocale, t: Translate) {
  const time = (minutes: number) => timeText(locale, minutes, t);
  switch (status.state) {
    case "open":
      return t("open", { time: time(status.until) });
    case "opensToday":
      return t("opensToday", { time: time(status.at) });
    case "opensLater":
      return t("opensLater", { weekday: weekdayName(locale, status.weekday), time: time(status.at) });
    case "opensOn":
      return t("opensOn", { date: dateText(locale, status.date, t), time: time(status.at) });
    case "closed":
      return t("closed");
  }
}
