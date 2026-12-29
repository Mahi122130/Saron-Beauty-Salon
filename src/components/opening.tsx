import { getLocale, getTranslations } from "next-intl/server";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { weekInShort, type DayHours } from "@/lib/opening";
import { openingText } from "@/lib/opening-text";
import { clockTime, weekdayName } from "@/lib/time-text";
import type { getOpening } from "@/server/content";
import { FlowerMark } from "./flowers";
import { ClockIcon } from "./icons";

const NBSP = "\u00a0"; // keeps "7:30 PM" on one line

const range = (from: number, to: number, clock: (minutes: number) => string) => `${clock(from).replaceAll(" ", NBSP)}${NBSP}– ${clock(to).replaceAll(" ", NBSP)}`;

/** A short range that must not break, neither at its spaces nor after its dash. */
const together = (text: string) => text.replaceAll(" ", NBSP).replaceAll("–", "–\u2060");

type Opening = Awaited<ReturnType<typeof getOpening>>;

/** "Open now, until 7:30 PM", or when the salon opens next. */
export async function OpeningNow({ opening, className = "" }: { opening: Opening; className?: string }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Salon")]);
  return (
    <p className={`flex items-start gap-3 font-semibold ${className}`}>
      <span className="grid h-[1lh] shrink-0 place-items-center text-plum">
        <ClockIcon />
      </span>
      {openingText(opening.status, locale, (key, values) => t(key, values))}
    </p>
  );
}

/** The week in one or a few lines, such as "Monday – Saturday", for the footer. */
export async function HoursInShort({ hours }: { hours: readonly DayHours[] }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Salon")]);
  return (
    <dl className="grid gap-3">
      {weekInShort(hours).map(({ first, last, open }) => (
        <div key={first}>
          <dt>{first === last ? weekdayName(locale, first) : `${weekdayName(locale, first)} – ${weekdayName(locale, last)}`}</dt>
          <dd className="text-rose tabular-nums">
            {open ? range(open.from, open.to, (m) => clockTime(locale, m)) : t("closedDay")}
            {open && locale !== "en" && <span className="block text-sm">{t("localHours", { range: together(range(open.from, open.to, ethiopianClock)) })}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The week. A list on small screens, and a row of circles, like the stylists, on large ones. */
export async function OpeningHours({ opening: { hours, today } }: { opening: Opening }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Salon")]);
  return (
    <dl className="rounded-4xl bg-white px-5 py-2 shadow-pink sm:px-8 lg:grid lg:grid-cols-7 lg:gap-5 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
      {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
        const isToday = weekday === today.weekday;
        const day = hours.find((h) => h.weekday === weekday);
        // Today shows the hours that are left after a closure, such as a holiday.
        const periods = isToday ? today.periods : day ? [{ from: day.openMin, to: day.closeMin }] : [];
        return (
          <div
            key={weekday}
            className={`flex items-baseline gap-x-3 border-t border-rose py-3 first:border-t-0 lg:flex-col lg:items-center lg:gap-y-5 lg:border-t-0 lg:py-0 lg:text-center ${isToday ? "font-semibold text-plum" : ""}`}
          >
            <dt
              className={`flex min-w-min flex-1 flex-wrap items-baseline gap-x-3 lg:relative lg:aspect-square lg:w-full lg:flex-none lg:flex-col lg:flex-nowrap lg:items-center lg:justify-center lg:gap-y-1.5 lg:rounded-full lg:font-semibold lg:shadow-pink ${
                isToday ? "lg:bg-linear-to-b lg:from-plum lg:to-berry lg:text-white" : "lg:bg-linear-to-b lg:from-white lg:to-rose"
              }`}
            >
              <span aria-hidden className="absolute inset-[5%] hidden rounded-full border border-current opacity-25 lg:block" />
              {weekdayName(locale, weekday)}
              {isToday && <span className="rounded-full bg-rose px-3 py-0.5 text-sm text-plum">{t("today")}</span>}
              <FlowerMark className="absolute -right-[2%] -bottom-[2%] hidden w-[34%] lg:block" />
            </dt>
            <dd className="text-right tabular-nums lg:text-center">
              {periods.length === 0 && t("closedDay")}
              {periods.map(({ from, to }) => (
                <span key={from} className="block">
                  {range(from, to, (m) => clockTime(locale, m))}
                  {locale !== "en" && (
                    <span className="block text-sm font-normal text-mauve">{t("localHours", { range: together(range(from, to, ethiopianClock)) })}</span>
                  )}
                </span>
              ))}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
