import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { addDays, addisDate, addisTime } from "@/lib/slots";
import { shortDay } from "@/lib/time-text";
import { withChoices } from "@/server/booking/params";

/** Monday to Sunday around a day. */
export function weekOf(date: string) {
  const monday = addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** One week of days, each with its number of visits, and ways to other weeks. */
export async function DayBar({ path, date, counts, query = {} }: { path: string; date: string; counts: Map<string, number>; query?: Record<string, string | undefined> }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Admin.calendar")]);
  const to = (day: string) => withChoices(path, { ...query, date: day });
  return (
    <div>
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {weekOf(date).map((day) => {
          const text = shortDay(locale, addisTime(day));
          return (
            <li key={day}>
              <Link
                href={to(day)}
                prefetch={false}
                aria-current={day === date ? "date" : undefined}
                className="flex h-full min-h-16 flex-col items-center justify-center rounded-2xl border border-rose px-1 py-2 text-center text-sm leading-snug hover:bg-rose aria-[current]:border-plum aria-[current]:bg-plum aria-[current]:text-white"
              >
                <span>{text.weekday}</span>
                <span className="text-base font-semibold">{text.gregorian}</span>
                {locale !== "en" && <span>{text.ethiopian}</span>}
                <span>{t("visits", { count: String(counts.get(day) ?? 0) })}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-x-6">
        <Link href={to(addDays(date, -7))} prefetch={false} className="link">{t("weekBefore")}</Link>
        <Link href={withChoices(path, { ...query, date: addisDate(new Date()) })} prefetch={false} className="link">{t("today")}</Link>
        <Link href={to(addDays(date, 7))} prefetch={false} className="link">{t("weekAfter")}</Link>
        <form className="ml-auto flex flex-wrap items-center gap-2">
          {Object.entries(query).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
          <input type="date" name="date" defaultValue={date} aria-label={t("chooseDay")} className="field w-auto" />
          <button type="submit" className="btn btn-line">{t("go")}</button>
        </form>
      </div>
    </div>
  );
}
