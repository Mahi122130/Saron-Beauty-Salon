import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { BookingStatus } from "@/generated/prisma/enums";
import type { AppLocale } from "@/i18n/routing";
import { addDays, addisTime } from "@/lib/slots";
import { getDb } from "../db";
import type { Admin } from "./access";
import { PAGE_SIZE, phoneDigits } from "./clients";

export type BookingFilter = { q?: string; status?: BookingStatus; stylist?: string; from?: string; to?: string; failed?: boolean; page: number };

/** From a chosen day on, the first visit comes first. Without one, the newest does. */
export async function findBookings(_: Admin, filter: BookingFilter) {
  const { q, status, stylist, from, to, failed, page } = filter;
  const digits = phoneDigits(q ?? "");
  const where: Prisma.BookingWhereInput = {
    status: status ?? { not: "EXPIRED" }, // times that were never paid for only show when asked for
    ...(stylist && { stylist: { slug: stylist } }),
    ...(failed && { messages: { some: { status: "FAILED" } }, startsAt: { gt: new Date() } }),
    ...((from || to) && { startsAt: { ...(from && { gte: addisTime(from) }), ...(to && { lt: addisTime(addDays(to, 1)) }) } }),
    ...(q && {
      OR: [
        { reference: { startsWith: q.toUpperCase() } },
        { contactName: { contains: q, mode: "insensitive" } },
        ...(digits.length >= 3 ? [{ contactPhone: { contains: digits } }] : []),
      ],
    }),
  };
  const rows = await getDb().booking.findMany({
    where,
    orderBy: [{ startsAt: from ? "asc" : "desc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    select: {
      id: true, reference: true, startsAt: true, status: true, contactName: true, contactPhone: true, serviceNames: true,
      stylist: { select: { translations: { select: { locale: true, name: true } } } },
    },
  });
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

export async function getBooking(_: Admin, id: string, locale: AppLocale) {
  const booking = await getDb().booking.findUnique({
    where: { id },
    include: {
      stylist: { select: { id: true, slug: true, translations: { where: { locale }, select: { name: true } } } },
      client: { select: { id: true, name: true, notes: true } },
      payments: { orderBy: { createdAt: "asc" }, include: { recordedBy: { select: { name: true } } } },
      messages: { orderBy: { nextAttemptAt: "asc" }, select: { id: true, template: true, status: true, sentAt: true, nextAttemptAt: true } },
    },
  });
  if (!booking) return null;
  const paidSantim = booking.payments.filter((p) => p.status === "PAID").reduce((sum, p) => sum + p.amountSantim, 0);
  return {
    ...booking,
    status: booking.status === "HELD" && booking.holdExpiresAt! <= new Date() ? ("EXPIRED" as const) : booking.status,
    paidSantim,
    restSantim: Math.max(0, booking.priceSantim - paidSantim),
  };
}
