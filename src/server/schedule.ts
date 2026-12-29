import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { addDays, addisDate, addisTime } from "@/lib/slots";
import type { Admin } from "./admin/access";
import { checkAccess, type CurrentUser } from "./auth/session";
import { getDb } from "./db";

type Period = { from: string; to: string };

async function readSchedule({ from, to }: Period, locale: AppLocale, stylistId?: string) {
  const db = getDb();
  const now = new Date();
  const inPeriod = { startsAt: { lt: addisTime(addDays(to, 1)) }, endsAt: { gt: addisTime(from) } };
  const [visits, timeOff] = await Promise.all([
    db.booking.findMany({
      where: {
        ...inPeriod,
        ...(stylistId && { stylistId }),
        OR: [{ status: { in: ["CONFIRMED", "COMPLETED", "NO_SHOW"] } }, { status: "HELD", holdExpiresAt: { gt: now } }],
      },
      orderBy: { startsAt: "asc" },
      // No phone number or email: a stylist does not need them.
      select: { id: true, stylistId: true, startsAt: true, endsAt: true, status: true, contactName: true, serviceNames: true, clientNote: true },
    }),
    db.timeOff.findMany({
      where: { ...inPeriod, ...(stylistId && { OR: [{ stylistId }, { stylistId: null }] }) },
      orderBy: { startsAt: "asc" },
    }),
  ]);
  return {
    visits: visits.map(({ serviceNames, ...v }) => ({ ...v, serviceName: (serviceNames as Record<string, string>)[locale] ?? "" })),
    timeOff,
  };
}

export type Schedule = Awaited<ReturnType<typeof readSchedule>>;
export type ScheduledVisit = Schedule["visits"][number];

/** The whole salon. Stylists who have left are listed only when they still have visits. */
export async function getSalonSchedule(_: Admin, period: Period, locale: AppLocale) {
  const [schedule, stylists] = await Promise.all([
    readSchedule(period, locale),
    getDb().stylist.findMany({
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      select: { id: true, isActive: true, translations: { where: { locale }, select: { name: true } } },
    }),
  ]);
  return {
    ...schedule,
    stylists: stylists
      .filter((s) => s.isActive || schedule.visits.some((v) => v.stylistId === s.id))
      .map((s) => ({ id: s.id, name: s.translations[0]?.name ?? "" })),
  };
}

/** Looks the stylist up by the signed-in user, so one stylist can never ask for another's schedule. */
export async function getOwnSchedule(user: CurrentUser, period: Period, locale: AppLocale) {
  if (checkAccess(user, ["STYLIST"]) !== "allowed") throw new Error("Not a stylist");
  const stylist = await getDb().stylist.findUnique({ where: { userId: user.id }, select: { id: true } });
  return stylist && readSchedule(period, locale, stylist.id);
}

/** How many visits each day has, for the row of days above a schedule. */
export function visitsPerDay(visits: readonly ScheduledVisit[]) {
  const days = new Map<string, number>();
  for (const v of visits) days.set(addisDate(v.startsAt), (days.get(addisDate(v.startsAt)) ?? 0) + 1);
  return days;
}
