import "server-only";
import { isRefundable } from "@/lib/deposit";
import type { Admin } from "../admin/access";
import { audit } from "../admin/audit";
import { getDb } from "../db";
import { announceVisit, stopReminders } from "../messages/queue";
import { markRefundDue } from "../payments/settle";
import { placeVisit, type NewTime } from "./manage";
import { bookableStylists, type Db } from "./slots";
import { changeBooking, lockStylists, Refusal } from "./transaction";

/** What the salon itself can do with a visit. The online change limit does not apply here. */

async function lockBooking(tx: Db, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
  const booking = await tx.booking.findUnique({ where: { id } });
  if (!booking) throw new Refusal("invalid");
  return booking;
}

/** Everything that was paid goes back, whatever the deposit terms say. */
export async function cancelBySalon(admin: Admin, bookingId: string, now = new Date()) {
  return changeBooking<void, "invalid">(async (tx) => {
    const booking = await lockBooking(tx, bookingId);
    if (booking.status === "CANCELLED") return;
    if (!["CONFIRMED", "HELD"].includes(booking.status)) throw new Refusal("invalid");
    await tx.booking.update({ where: { id: bookingId }, data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "SALON" } });
    await stopReminders(tx, bookingId, now);
    const paid = await tx.payment.findMany({ where: { bookingId, status: "PAID" } });
    for (const payment of paid) await markRefundDue(tx, payment, "SALON_CANCELLED");
    if (booking.status === "CONFIRMED") await announceVisit(tx, "cancelled", booking, now);
    await audit(tx, admin, "booking.cancel", "Booking", bookingId);
  });
}

export async function moveBySalon(admin: Admin, bookingId: string, to: NewTime, now = new Date()) {
  return changeBooking<void, "invalid" | "taken">(async (tx) => {
    const seen = await tx.booking.findUnique({ where: { id: bookingId }, select: { serviceId: true, stylistId: true } });
    if (!seen) throw new Refusal("invalid");
    const candidates = await bookableStylists(tx, seen.serviceId, to.stylistId);
    await lockStylists(tx, [...new Set([...candidates, seen.stylistId])], now); // stylists always before the booking
    const booking = await lockBooking(tx, bookingId);
    if (booking.status !== "CONFIRMED") throw new Refusal("invalid");
    const moved = await placeVisit(tx, booking, candidates, to, now, true);
    await audit(tx, admin, "booking.move", "Booking", bookingId, { startsAt: [booking.startsAt.toISOString(), moved.startsAt.toISOString()] });
  });
}

/** Marks what happened with a visit once it has begun, or takes that back. */
export async function recordOutcome(admin: Admin, bookingId: string, outcome: "COMPLETED" | "NO_SHOW" | "CONFIRMED", now = new Date()) {
  return changeBooking<void, "invalid" | "taken">(async (tx) => {
    const seen = await tx.booking.findUnique({ where: { id: bookingId }, select: { stylistId: true } });
    if (!seen) throw new Refusal("invalid");
    await lockStylists(tx, [seen.stylistId], now); // a missed visit that comes back needs its time to be free
    const booking = await lockBooking(tx, bookingId);
    if (booking.status === outcome) return;
    const from = outcome === "CONFIRMED" ? ["COMPLETED", "NO_SHOW"] : ["CONFIRMED"];
    if (!from.includes(booking.status) || booking.startsAt > now) throw new Refusal("invalid");
    await tx.booking.update({ where: { id: bookingId }, data: { status: outcome } });
    await stopReminders(tx, bookingId, now);
    if (outcome === "NO_SHOW" && isRefundable(booking.depositTerms, { by: "NO_SHOW" })) {
      const paid = await tx.payment.findMany({ where: { bookingId, purpose: "DEPOSIT", status: "PAID" } });
      for (const payment of paid) await markRefundDue(tx, payment, "NO_SHOW");
    }
    if (booking.status === "NO_SHOW") {
      // Only what was marked for this reason, and only while nobody has begun to return it.
      await tx.payment.updateMany({
        where: { bookingId, status: "REFUND_DUE", refundReason: "NO_SHOW", refundAskedAt: null },
        data: { status: "PAID", refundReason: null, refundError: null },
      });
    }
    await audit(tx, admin, "booking.outcome", "Booking", bookingId, { status: [booking.status, outcome] });
  });
}

/** Makes every earlier private link of a booking stop working. */
export async function replaceManageLink(admin: Admin, bookingId: string) {
  return getDb().$transaction(async (tx) => {
    const booking = await tx.booking.update({
      where: { id: bookingId },
      data: { manageTokenVersion: { increment: 1 } },
      select: { id: true, manageTokenVersion: true },
    });
    await audit(tx, admin, "booking.newLink", "Booking", bookingId);
    return booking;
  });
}
