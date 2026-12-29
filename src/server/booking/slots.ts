import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { addDays, addisDate, addisTime, freeStarts } from "@/lib/slots";

export type Db = Prisma.TransactionClient;
export type Slot = { date: string; minutes: number; startsAt: Date; /** The least busy that day comes first. */ stylistIds: string[] };

const MINUTE = 60_000;

/** The stylists who can be booked for a service, in the salon's own order. */
export async function bookableStylists(db: Db, serviceId: string, stylistId?: string | null) {
  const rows = await db.stylist.findMany({
    where: { isActive: true, services: { some: { serviceId, service: { isActive: true } } }, ...(stylistId && { id: stylistId }) },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/** Every time that can be booked now, over the whole period in which the salon takes bookings, or on one day of it. */
export async function findSlots(
  db: Db,
  { stylistIds, durationMin, now, date, ignoreBookingId, byStaff }: {
    stylistIds: readonly string[];
    durationMin: number;
    now: Date;
    date?: string;
    /** The visit being moved: its own time counts as free. */
    ignoreBookingId?: string;
    /** The salon itself can also use a time that is about to start. */
    byStaff?: boolean;
  },
): Promise<Slot[]> {
  const settings = await db.siteSettings.findUnique({ where: { id: 1 } });
  if (!settings || stylistIds.length === 0) return [];
  const today = addisDate(now);
  const lastDay = addDays(today, settings.maxAdvanceDays);
  if (date && (date < today || date > lastDay)) return [];
  const [from, to] = [date ?? today, date ?? lastDay];
  const period = { startsAt: { lt: addisTime(addDays(to, 1)) }, endsAt: { gt: addisTime(from) } };
  const ids = [...stylistIds];

  const hours = await db.businessHours.findMany();
  const shifts = await db.stylistHours.findMany({ where: { stylistId: { in: ids } } });
  const timeOff = await db.timeOff.findMany({ where: { ...period, OR: [{ stylistId: null }, { stylistId: { in: ids } }] } });
  const visits = await db.booking.findMany({
    where: {
      ...period,
      stylistId: { in: ids },
      ...(ignoreBookingId && { id: { not: ignoreBookingId } }),
      OR: [{ status: { in: ["CONFIRMED", "COMPLETED"] } }, { status: "HELD", holdExpiresAt: { gt: now } }],
    },
    select: { stylistId: true, startsAt: true, endsAt: true },
  });

  const earliest = new Date(now.getTime() + (byStaff ? 0 : settings.minNoticeMin * MINUTE));
  const slots: Slot[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const byStart = new Map<number, string[]>();
    const load = (id: string) => visits.filter((v) => v.stylistId === id && addisDate(v.startsAt) === day).length;
    const leastBusyFirst = ids.map((id) => ({ id, load: load(id) })).sort((a, b) => a.load - b.load);
    for (const { id } of leastBusyFirst) {
      const starts = freeStarts({
        date: day,
        hours,
        shifts: shifts.filter((s) => s.stylistId === id),
        busy: [...timeOff.filter((t) => t.stylistId === null || t.stylistId === id), ...visits.filter((v) => v.stylistId === id)],
        durationMin,
        stepMin: settings.slotStepMin,
        earliest,
      });
      for (const minutes of starts) byStart.set(minutes, [...(byStart.get(minutes) ?? []), id]);
    }
    for (const [minutes, stylists] of [...byStart].sort((a, b) => a[0] - b[0])) {
      slots.push({ date: day, minutes, startsAt: addisTime(day, minutes), stylistIds: stylists });
    }
  }
  return slots;
}
