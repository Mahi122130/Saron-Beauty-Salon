import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { addDays, addisDate, addisTime, DAY_PARTS, dayPart, toClock, type DayPart } from "@/lib/slots";
import { clockTime, dateText, shortDay } from "@/lib/time-text";

const DAYS_SHOWN = 14;
type Choice = { date?: string; time?: string; part?: DayPart };

/** Free days, two weeks at a time, and the free times of one day. Every choice is a link made by `href`. */
export async function TimePicker({ slots, date, part, href }: {
  slots: readonly { date: string; minutes: number }[];
  date?: string;
  part?: DayPart;
  href: (choice: Choice) => string;
}) {
  const [locale, t, salon] = await Promise.all([getLocale(), getTranslations("Book"), getTranslations("Salon")]);
  if (slots.length === 0) return <p className="mt-6">{t("noTimes")}</p>;

  const inPart = (s: { minutes: number }) => !part || dayPart(s.minutes) === part;
  const today = addisDate(new Date());
  const last = slots.at(-1)!.date;
  const wanted = date && date >= today && date <= last ? date : undefined;
  const day = wanted ?? (slots.find(inPart) ?? slots[0]!).date;
  const free = new Set(slots.map((s) => s.date));

  let first = today;
  while (addDays(first, DAYS_SHOWN) <= day) first = addDays(first, DAYS_SHOWN);
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(first, i)).filter((d) => d <= last);
  const next = addDays(first, DAYS_SHOWN);
  const onDay = slots.filter((s) => s.date === day);
  const local = locale !== "en";

  return (
    <>
      <ul className={`mt-6 grid gap-2 sm:grid-cols-7 ${local ? "grid-cols-3" : "grid-cols-4"}`}>
        {days.map((d) => {
          const text = shortDay(locale, addisTime(d));
          const face = (
            <>
              <span className="text-sm">{text.weekday}</span>
              <span className="font-semibold">{text.gregorian}</span>
              {local && (
                <span className="text-sm">
                  <span aria-hidden>{text.ethiopian}</span>
                  <span className="sr-only">{t("localDate", { date: text.ethiopian })}</span>
                </span>
              )}
            </>
          );
          const box = "flex h-full min-h-16 flex-col items-center justify-center rounded-2xl px-1 py-2 text-center leading-snug";
          return (
            <li key={d}>
              {free.has(d) ? (
                <Link
                  href={href({ date: d, part })}
                  scroll={false}
                  prefetch={false}
                  aria-current={d === day ? "date" : undefined}
                  className={`${box} border border-mauve hover:bg-rose aria-[current]:border-plum aria-[current]:bg-plum aria-[current]:text-white`}
                >
                  {face}
                </Link>
              ) : (
                <span className={`${box} text-mauve line-through`}>
                  {face}
                  <span className="sr-only">{t("dayFull")}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap justify-between gap-x-6">
        {first > today ? (
          <Link href={href({ date: addDays(first, -DAYS_SHOWN), part })} scroll={false} prefetch={false} className="link">
            {t("earlier")}
          </Link>
        ) : (
          <span />
        )}
        {next <= last && (
          <Link href={href({ date: slots.find((s) => s.date >= next)!.date, part })} scroll={false} prefetch={false} className="link">
            {t("later")}
          </Link>
        )}
      </div>

      <h2 className="mt-8 text-item">{dateText(locale, addisTime(day), salon)}</h2>
      {onDay.length === 0 && <p className="mt-3">{t("noTimesDay")}</p>}
      {onDay.length > 0 && !onDay.some(inPart) && <p className="mt-3">{t("noTimesPart")}</p>}
      {DAY_PARTS.map((name) => {
        const times = onDay.filter((s) => inPart(s) && dayPart(s.minutes) === name);
        return (
          times.length > 0 && (
            <section key={name} className="mt-5">
              <h3 className="font-sans text-sm text-mauve">{t(name)}</h3>
              <ul className={`mt-2 grid gap-2 ${local ? "grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))]"}`}>
                {times.map(({ minutes }) => (
                  <li key={minutes}>
                    <Link
                      href={href({ date: day, time: toClock(minutes) })}
                      prefetch={false}
                      className="flex h-full min-h-12 flex-col items-center justify-center rounded-2xl border border-plum px-1 py-2 text-center leading-snug text-plum tabular-nums hover:bg-plum hover:text-white"
                    >
                      <span className="font-semibold">{clockTime(locale, minutes)}</span>
                      {local && <span className="text-sm">{t("localTime", { time: ethiopianClock(minutes) })}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
      {part && (
        <Link href={href({ date: day })} scroll={false} prefetch={false} className="link mt-4">
          {t("allTimes")}
        </Link>
      )}
    </>
  );
}
