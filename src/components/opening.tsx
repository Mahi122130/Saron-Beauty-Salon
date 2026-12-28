import { getLocale, getTranslations } from "next-intl/server";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { openingText } from "@/lib/opening-text";
import { clockTime, weekdayName } from "@/lib/time-text";
import type { getOpening } from "@/server/content";
import { ClockIcon } from "./icons";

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

export async function OpeningHours({ opening: { hours, today } }: { opening: Opening }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Salon")]);
  const range = (from: number, to: number, clock: (minutes: number) => string) => `${clock(from)} – ${clock(to)}`;
  return (
    <dl>
      {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
        const isToday = weekday === today.weekday;
        const day = hours.find((h) => h.weekday === weekday);
        // Today shows the hours that are left after a closure, such as a holiday.
        const periods = isToday ? today.periods : day ? [{ from: day.openMin, to: day.closeMin }] : [];
        return (
          <div
            key={weekday}
            className={`flex items-baseline gap-x-3 border-t border-rose py-3 ${isToday ? "font-semibold text-plum" : ""}`}
          >
            <dt className="flex min-w-min flex-1 flex-wrap items-baseline gap-x-3">
              {weekdayName(locale, weekday)}
              {isToday && <span className="rounded-full bg-rose px-3 py-0.5 text-sm">{t("today")}</span>}
            </dt>
            <dd className="text-right tabular-nums">
              {periods.length === 0 && t("closedDay")}
              {periods.map(({ from, to }) => (
                <span key={from} className="block">
                  {range(from, to, (m) => clockTime(locale, m))}
                  {locale !== "en" && (
                    <span className="block text-sm font-normal text-mauve">{t("localHours", { range: range(from, to, ethiopianClock) })}</span>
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
