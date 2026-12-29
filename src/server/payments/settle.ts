import "server-only";
import type { Db } from "../booking/slots";
import { changeBooking, lockStylists } from "../booking/transaction";
import { announceVisit, scheduleReminder, tellSalonToRefund } from "../messages/queue";

/** Marks money that has to go back and tells the salon. Nothing is returned without a person deciding it. */
export async function markRefundDue(tx: Db, payment: { id: string }, reason: string, extra: { paidAt?: Date; providerRef?: string | null } = {}) {
  const due = await tx.payment.update({ where: { id: payment.id }, data: { status: "REFUND_DUE", refundReason: reason, ...extra } });
  await tellSalonToRefund(tx, due);
  return due;
}

/**
 * Records that money has arrived for a deposit, and books the visit. The money is always kept on record: when
 * the booking cannot use it, because it is already paid or its time is gone, the payment becomes REFUND_DUE.
 * Repeating the call changes nothing. Call only after the provider has confirmed the payment.
 */
export async function settlePayment(txRef: string, paidAt = new Date(), providerRef: string | null = null) {
  const first = await changeBooking((tx) => settle(tx, txRef, paidAt, providerRef, true));
  if (first.ok) return first.value;
  // The database gave the time to someone else at the same moment, so the hold cannot come back.
  const second = await changeBooking((tx) => settle(tx, txRef, paidAt, providerRef, false));
  if (!second.ok) throw new Error("The payment could not be recorded");
  return second.value;
}

async function settle(tx: Db, txRef: string, now: Date, providerRef: string | null, mayRevive: boolean) {
  const { booking: before } = await tx.payment.findUniqueOrThrow({ where: { txRef }, select: { booking: { select: { id: true, stylistId: true } } } });
  // The same order as everywhere else: stylists first, then the booking. An expired hold is marked here too.
  await lockStylists(tx, [before.stylistId], now);
  // Payments for one booking wait for each other here, so two cannot both count as the first.
  await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${before.id} FOR UPDATE`;
  const payment = await tx.payment.findUniqueOrThrow({ where: { txRef } });
  if (["PAID", "REFUND_DUE", "REFUNDED"].includes(payment.status)) return payment;

  const booking = await tx.booking.findUniqueOrThrow({ where: { id: before.id } });
  const paidBefore = (await tx.payment.count({ where: { bookingId: booking.id, purpose: payment.purpose, status: "PAID" } })) > 0;
  const lateButFree = mayRevive && booking.status === "EXPIRED" && !paidBefore && booking.startsAt > now && (await isStillFree(tx, booking));
  const active = ["HELD", "CONFIRMED", "COMPLETED"].includes(booking.status);
  if (!active && !lateButFree) return markRefundDue(tx, payment, "BOOKING_NOT_ACTIVE", { paidAt: now, providerRef });
  if (paidBefore) return markRefundDue(tx, payment, "PAID_TWICE", { paidAt: now, providerRef });

  const paid = await tx.payment.update({ where: { txRef }, data: { status: "PAID", paidAt: now, providerRef } });
  if (booking.status === "HELD" || lateButFree) {
    await tx.booking.update({ where: { id: booking.id }, data: { status: "CONFIRMED", holdExpiresAt: null } });
    await announceVisit(tx, "booked", booking, now);
    await scheduleReminder(tx, booking, now);
  }
  return paid;
}

async function isStillFree(tx: Db, { id, stylistId, startsAt, endsAt }: { id: string; stylistId: string; startsAt: Date; endsAt: Date }) {
  const overlap = { startsAt: { lt: endsAt }, endsAt: { gt: startsAt } };
  const [visits, closures] = await Promise.all([
    tx.booking.count({ where: { id: { not: id }, stylistId, status: { in: ["HELD", "CONFIRMED", "COMPLETED"] }, ...overlap } }),
    tx.timeOff.count({ where: { OR: [{ stylistId }, { stylistId: null }], ...overlap } }),
  ]);
  return visits + closures === 0;
}
