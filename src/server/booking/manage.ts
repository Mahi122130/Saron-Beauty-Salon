import "server-only";
import type { Booking } from "@/generated/prisma/client";
import type { AppLocale } from "@/i18n/routing";
import { changeUntil as lastChange, isRefundable } from "@/lib/deposit";
import { getDb } from "../db";
import { announceVisit, scheduleReminder, stopReminders } from "../messages/queue";
import { checkBookingPayments } from "../payments/deposits";
import { markRefundDue } from "../payments/settle";
import { readManageToken } from "./link";
import { bookableStylists, findSlots, type Db } from "./slots";
import { changeBooking, lockStylists, Refusal } from "./transaction";

type Change = "invalid" | "tooLate" | "taken";

/** What the holder of a private link may see, or null when the link is wrong or was replaced. */
export async function openManageLink(token: string, locale: AppLocale, now = new Date()) {
  const link = readManageToken(token);
  if (!link) return null;
  const [booking, settings] = await Promise.all([
    getDb().booking.findUnique({
      where: { id: link.id, manageTokenVersion: link.version },
      include: {
        stylist: { select: { slug: true, translations: { where: { locale }, select: { name: true } } } },
        payments: { where: { purpose: "DEPOSIT" }, orderBy: { createdAt: "desc" }, select: { status: true, amountSantim: true } },
      },
    }),
    getDb().siteSettings.findUniqueOrThrow({ where: { id: 1 }, select: { changeCutoffMin: true } }),
  ]);
  if (!booking) return null;
  const { stylist, serviceNames, payments, ...visit } = booking;
  const changeUntil = lastChange(visit.startsAt, visit.depositTerms, settings.changeCutoffMin);
  const total = (status: "PAID" | "REFUND_DUE" | "REFUNDED") => payments.filter((p) => p.status === status).reduce((sum, p) => sum + p.amountSantim, 0);
  const status = visit.status === "HELD" && visit.holdExpiresAt! <= now ? ("EXPIRED" as const) : visit.status;
  const inTime = now < changeUntil;
  return {
    id: visit.id,
    reference: visit.reference,
    status,
    startsAt: visit.startsAt,
    durationMin: visit.durationMin,
    priceSantim: visit.priceSantim,
    contactName: visit.contactName,
    hasEmail: visit.contactEmail !== null,
    holdExpiresAt: status === "HELD" ? visit.holdExpiresAt : null,
    deposit: {
      askedSantim: visit.depositSantim,
      paidSantim: total("PAID"),
      refundDueSantim: total("REFUND_DUE"),
      refundedSantim: total("REFUNDED"),
      lastFailed: payments[0]?.status === "FAILED",
      isRefundable: isRefundable(visit.depositTerms, { by: "CLIENT", at: now, startsAt: visit.startsAt }),
    },
    serviceId: visit.serviceId,
    serviceName: (serviceNames as Record<string, string>)[locale] ?? "",
    anyStylist: visit.anyStylist,
    stylistSlug: stylist.slug,
    stylistName: stylist.translations[0]?.name ?? "",
    changeUntil,
    isUpcoming: visit.startsAt > now && (status === "CONFIRMED" || status === "HELD"),
    canCancel: inTime && (status === "CONFIRMED" || status === "HELD"),
    canMove: inTime && status === "CONFIRMED",
  };
}

/** For the pages a client comes back to after paying: looks up an open payment first. */
export async function openPaidVisit(token: string, locale: AppLocale) {
  const link = readManageToken(token);
  if (link) await checkBookingPayments(link.id);
  return openManageLink(token, locale);
}

export type Visit = NonNullable<Awaited<ReturnType<typeof openManageLink>>>;

/** Reads the booking again under a lock, so that a link replaced a moment ago no longer works. */
async function lockVisit(tx: Db, token: string, now: Date) {
  const link = readManageToken(token);
  if (!link) throw new Refusal("invalid");
  await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${link.id} FOR UPDATE`;
  const booking = await tx.booking.findUnique({ where: { id: link.id, manageTokenVersion: link.version } });
  if (!booking) throw new Refusal("invalid");
  const { changeCutoffMin } = await tx.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  const inTime = now < lastChange(booking.startsAt, booking.depositTerms, changeCutoffMin);
  return { booking, inTime };
}

/** Cancelling twice changes nothing the second time. A paid deposit follows the terms the client accepted. */
export async function cancelVisit(token: string, now = new Date()) {
  return changeBooking<void, Change>(async (tx) => {
    const { booking, inTime } = await lockVisit(tx, token, now);
    if (booking.status === "CANCELLED") return;
    if (!["CONFIRMED", "HELD"].includes(booking.status)) throw new Refusal("invalid");
    if (!inTime) throw new Refusal("tooLate");
    await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "CLIENT" } });
    await stopReminders(tx, booking.id, now);
    const depositBack = isRefundable(booking.depositTerms, { by: "CLIENT", at: now, startsAt: booking.startsAt });
    // The terms are about the deposit. Anything paid beyond it was for a visit that will not take place.
    const paid = await tx.payment.findMany({ where: { bookingId: booking.id, status: "PAID", ...(!depositBack && { purpose: "BALANCE" }) } });
    for (const payment of paid) await markRefundDue(tx, payment, payment.purpose === "DEPOSIT" ? "CANCELLED_IN_TIME" : "BOOKING_NOT_ACTIVE");
    // Someone who left before paying already knows, and never had a booked visit.
    if (booking.status === "CONFIRMED") await announceVisit(tx, "cancelled", booking, now);
  });
}

export type NewTime = { stylistId: string | null; date: string; minutes: number };

/** Gives a visit its new time and tells the client. The caller holds the locks and has checked who is asking. */
export async function placeVisit(tx: Db, booking: Booking, candidates: string[], to: NewTime, now: Date, byStaff = false) {
  const slots = await findSlots(tx, { stylistIds: candidates, durationMin: booking.durationMin, now, date: to.date, ignoreBookingId: booking.id, byStaff });
  const slot = slots.find((s) => s.minutes === to.minutes);
  if (!slot) throw new Refusal("taken");
  // With "any stylist" the client keeps the one they have, if possible.
  const stylistId = slot.stylistIds.includes(booking.stylistId) ? booking.stylistId : slot.stylistIds[0]!;
  const moved = await tx.booking.update({
    where: { id: booking.id },
    data: {
      stylistId,
      anyStylist: to.stylistId === null,
      startsAt: slot.startsAt,
      endsAt: new Date(slot.startsAt.getTime() + booking.durationMin * 60_000),
    },
  });
  await stopReminders(tx, booking.id, now);
  await announceVisit(tx, "moved", moved, now);
  await scheduleReminder(tx, moved, now);
  return moved;
}

/** Moves a visit in one step: if the new time is taken, the old one is kept. Price and length stay as booked. */
export async function moveVisit(
  token: string,
  to: NewTime,
  now = new Date(),
) {
  return changeBooking<void, Change>(async (tx) => {
    const link = readManageToken(token);
    const seen = link && (await tx.booking.findUnique({ where: { id: link.id }, select: { serviceId: true, stylistId: true } }));
    if (!seen) throw new Refusal("invalid");
    const candidates = await bookableStylists(tx, seen.serviceId, to.stylistId);
    await lockStylists(tx, [...new Set([...candidates, seen.stylistId])], now); // stylists always before the booking
    const { booking, inTime } = await lockVisit(tx, token, now);
    if (booking.status !== "CONFIRMED") throw new Refusal("invalid");
    if (!inTime) throw new Refusal("tooLate");
    await placeVisit(tx, booking, candidates, to, now);
  });
}
