import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { DayBar, weekOf } from "@/components/admin/days";
import { texts, VisitBadge, type Query } from "@/components/admin/parts";
import { SignOutButton } from "@/components/sign-out-button";
import { Link } from "@/i18n/navigation";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { addDays, addisDate, addisTime } from "@/lib/slots";
import { clockTime, weekdayName } from "@/lib/time-text";
import { requireRole } from "@/server/auth/session";
import { choices, withChoices } from "@/server/booking/params";
import { getOwnSchedule, visitsPerDay } from "@/server/schedule";
import { getOwnWorkingHours } from "@/server/stylists";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Stylist"))("title"), robots: { index: false } };
}

export default async function StylistPage({ searchParams }: { searchParams: Query }) {
  const user = await requireRole("STYLIST");
  const query = await searchParams;
  const date = choices.parse(query).date ?? addisDate(new Date());
  const wholeWeek = query.view === "week";
  const week = weekOf(date);
  const [locale, t, text] = await Promise.all([getLocale(), getTranslations("Stylist"), texts()]);
  const [hours, schedule] = await Promise.all([getOwnWorkingHours(user.id), getOwnSchedule(user, { from: week[0]!, to: week[6]! }, locale)]);
  return (
    <div id="dashboard" className="mx-auto max-w-[52rem]">
      <h1 className="text-title">{t("title")}</h1>
      <p className="mt-4">{t("greeting", { name: user.name })}</p>
      {!schedule && <p className="mt-8">{t("notLinked")}</p>}
      {schedule && (
        <>
          <div className="mt-8">
            <DayBar path="/stylist" date={date} counts={visitsPerDay(schedule.visits)} query={{ view: wholeWeek ? "week" : undefined }} />
          </div>
          <p className="mt-4">
            <Link href={withChoices("/stylist", { date, view: wholeWeek ? undefined : "week" })} prefetch={false} className="link">{t(wholeWeek ? "showDay" : "showWeek")}</Link>
          </p>
          {(wholeWeek ? week : [date]).map((day) => {
            const [from, to] = [addisTime(day), addisTime(addDays(day, 1))];
            const visits = schedule.visits.filter((v) => addisDate(v.startsAt) === day);
            const off = schedule.timeOff.filter((o) => o.startsAt < to && o.endsAt > from);
            return (
              <section key={day} className="mt-6">
                <h2 className="text-item">{text.day(day)}</h2>
                {off.map((o) => (
                  <p key={o.id} className="mt-3 rounded-3xl border border-dashed border-mauve px-5 py-3">
                    <span className="font-semibold">{t("off")}</span> {t("timeRange", { start: text.when(o.startsAt), end: text.when(o.endsAt) })}
                    {o.reason && <span className="block text-mauve">{o.reason}</span>}
                  </p>
                ))}
                {visits.length === 0 && <p className="mt-3 text-mauve">{t("noVisits")}</p>}
                <ul className="mt-3 grid gap-3">
                  {visits.map((v) => (
                    <li key={v.id} className="rounded-3xl bg-blush px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <p className="font-semibold tabular-nums">{t("timeRange", { start: text.time(v.startsAt), end: text.time(v.endsAt) })}</p>
                        {v.status !== "CONFIRMED" && <VisitBadge status={v.status} />}
                      </div>
                      <p className="mt-1 font-serif text-item">{v.serviceName}</p>
                      <p>{v.contactName}</p>
                      {v.clientNote && <p className="mt-1 text-mauve">{t("note", { note: v.clientNote })}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
      {hours && (
        <>
          <h2 className="mt-12 border-t border-rose pt-8 text-item">{t("workingHours")}</h2>
          <dl id="working-hours" className="mt-4 max-w-md divide-y divide-rose">
            {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
              const ranges = hours.filter((h) => h.weekday === weekday);
              return (
                <div key={weekday} className="flex flex-wrap justify-between gap-x-6 py-3">
                  <dt className="font-semibold">{weekdayName(locale, weekday)}</dt>
                  <dd>
                    {ranges.length === 0
                      ? t("dayOff")
                      : ranges.map((r) => (
                          <span key={r.startMin} className="block">
                            {t("timeRange", { start: clockTime(locale, r.startMin), end: clockTime(locale, r.endMin) })}
                            {locale !== "en" && (
                              <span className="block text-sm text-mauve">
                                {t("localTimeRange", { start: ethiopianClock(r.startMin), end: ethiopianClock(r.endMin) })}
                              </span>
                            )}
                          </span>
                        ))}
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
      <SignOutButton />
    </div>
  );
}
