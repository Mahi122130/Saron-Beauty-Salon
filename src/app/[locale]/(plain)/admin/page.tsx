import { getTranslations } from "next-intl/server";
import { DayCalendar } from "@/components/admin/calendar";
import { DayBar, weekOf } from "@/components/admin/days";
import { texts, type Query } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { addisDate } from "@/lib/slots";
import { requireAdmin } from "@/server/admin/access";
import { getTasks } from "@/server/admin/overview";
import { adminMetadata } from "@/server/admin/page";
import { choices } from "@/server/booking/params";
import { getDb } from "@/server/db";
import { getSalonSchedule, visitsPerDay } from "@/server/schedule";

export const generateMetadata = adminMetadata("calendar");

export default async function CalendarPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const today = addisDate(new Date());
  const date = choices.parse(await searchParams).date ?? today;
  const week = weekOf(date);
  const text = await texts();
  const [t, tasks, schedule, hours] = await Promise.all([
    getTranslations("Admin"),
    getTasks(admin),
    getSalonSchedule(admin, { from: week[0]!, to: week[6]! }, text.locale),
    getDb().businessHours.findUnique({ where: { weekday: new Date(date).getUTCDay() } }),
  ]);
  const waiting = [
    { count: tasks.refunds, key: "taskRefunds", href: "/admin/payments" },
    { count: tasks.unmarked, key: "taskUnmarked", href: `/admin/bookings?status=CONFIRMED&to=${today}` },
    { count: tasks.failedMessages, key: "taskMessages", href: "/admin/bookings?failed=1" },
    { count: tasks.texts, key: "taskTexts", href: "/admin/services" },
  ].filter((w) => w.count > 0);
  return (
    <>
      <h1 className="text-title">{t("title")}</h1>
      {tasks.backupLate && <p role="alert" className="mt-6 border-l-4 border-danger bg-blush p-4 font-semibold">{t("backupLate")}</p>}
      {waiting.length > 0 && (
        <section aria-label={t("tasks")} className="mt-6 rounded-4xl bg-blush px-6 py-4">
          <h2 className="text-item">{t("tasks")}</h2>
          <ul className="flex flex-wrap gap-x-8">
            {waiting.map((w) => (
              <li key={w.key}>
                <Link href={w.href} className="link">{t(w.key as "taskRefunds", { count: String(w.count) })}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-8 mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-item">{text.day(date)}</h2>
        <Link href="/book" className="btn">{t("bookings.new")}</Link>
      </div>
      <DayBar path="/admin" date={date} counts={visitsPerDay(schedule.visits)} />
      <div className="mt-8">
        {!hours && <p className="mb-4">{t("calendar.closed")}</p>}
        <DayCalendar date={date} opens={hours?.openMin} closes={hours?.closeMin} schedule={schedule} />
      </div>
    </>
  );
}
