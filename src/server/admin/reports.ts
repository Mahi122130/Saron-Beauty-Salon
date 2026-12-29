import "server-only";
import type { SalonPaymentMethod } from "@/generated/prisma/enums";
import type { AppLocale } from "@/i18n/routing";
import { addDays, addisDate, addisTime } from "@/lib/slots";
import { getDb } from "../db";
import type { Admin } from "./access";

type Line = { name: string; santim: number; count: number };

function group<T>(rows: readonly T[], keyOf: (row: T) => { id: string; name: string }, santimOf: (row: T) => number): Line[] {
  const lines = new Map<string, Line>();
  for (const row of rows) {
    const { id, name } = keyOf(row);
    const line = lines.get(id) ?? { name, santim: 0, count: 0 };
    lines.set(id, { ...line, santim: line.santim + santimOf(row), count: line.count + 1 });
  }
  return [...lines.values()].sort((a, b) => b.santim - a.santim);
}

export const monthAfter = (month: string, by = 1) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

/** One month in Addis Ababa. Counts money that was received and kept: PAID, and never a test payment. */
export async function getReport(_: Admin, month: string, locale: AppLocale) {
  const db = getDb();
  const [from, to] = [`${month}-01`, `${monthAfter(month)}-01`];
  const period = { gte: addisTime(from), lt: addisTime(to) };
  const name = { translations: { where: { locale }, select: { name: true } } } as const;
  const [payments, tests, refunded, visits] = await Promise.all([
    db.payment.findMany({
      where: { status: "PAID", isTest: false, paidAt: period },
      select: {
        amountSantim: true, paidAt: true, purpose: true, salonMethod: true,
        booking: { select: { serviceId: true, stylistId: true, service: { select: name }, stylist: { select: name } } },
      },
    }),
    db.payment.count({ where: { status: "PAID", isTest: true, paidAt: period } }),
    db.payment.aggregate({ where: { status: "REFUNDED", isTest: false, refundedAt: period }, _sum: { amountSantim: true } }),
    db.booking.groupBy({ by: ["status"], where: { startsAt: period, status: { in: ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] } }, _count: true }),
  ]);
  const sum = (rows: typeof payments) => rows.reduce((total, p) => total + p.amountSantim, 0);
  const days: { date: string; santim: number }[] = [];
  for (let date = from; date < to; date = addDays(date, 1)) {
    days.push({ date, santim: sum(payments.filter((p) => addisDate(p.paidAt!) === date)) });
  }
  return {
    totalSantim: sum(payments),
    depositSantim: sum(payments.filter((p) => p.purpose === "DEPOSIT")),
    refundedSantim: refunded._sum.amountSantim ?? 0,
    testsLeftOut: tests,
    byMethod: group(payments.filter((p) => p.salonMethod), (p) => ({ id: p.salonMethod!, name: p.salonMethod! }), (p) => p.amountSantim) as (Line & { name: SalonPaymentMethod })[],
    byService: group(payments, (p) => ({ id: p.booking.serviceId, name: p.booking.service.translations[0]?.name ?? "" }), (p) => p.amountSantim),
    byStylist: group(payments, (p) => ({ id: p.booking.stylistId, name: p.booking.stylist.translations[0]?.name ?? "" }), (p) => p.amountSantim),
    days,
    visits: Object.fromEntries(visits.map((v) => [v.status, v._count])) as Partial<Record<"CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW", number>>,
  };
}
