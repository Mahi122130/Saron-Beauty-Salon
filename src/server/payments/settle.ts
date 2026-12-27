import "server-only";
import { getDb } from "../db";

/**
 * Records that money has arrived for a payment. The money is always kept on record: when the booking
 * cannot use it, because it is already paid or no longer active, the payment becomes REFUND_DUE.
 * Repeating the call changes nothing.
 */
export async function settlePayment(txRef: string, paidAt = new Date()) {
  return getDb().$transaction(async (tx) => {
    const { bookingId } = await tx.payment.findUniqueOrThrow({ where: { txRef }, select: { bookingId: true } });
    // Payments for one booking wait for each other here, so two cannot both count as the first.
    const [booking] = await tx.$queryRaw<{ active: boolean }[]>`
      SELECT "status" IN ('HELD', 'CONFIRMED', 'COMPLETED') AS active FROM "Booking" WHERE "id" = ${bookingId} FOR UPDATE`;
    const payment = await tx.payment.findUniqueOrThrow({ where: { txRef } });
    if (["PAID", "REFUND_DUE", "REFUNDED"].includes(payment.status)) return payment;

    const alreadyPaid =
      (await tx.payment.count({ where: { bookingId, purpose: payment.purpose, status: "PAID" } })) > 0;
    const refundReason = !booking?.active ? "BOOKING_NOT_ACTIVE" : alreadyPaid ? "PAID_TWICE" : null;
    return tx.payment.update({
      where: { txRef },
      data: { status: refundReason ? "REFUND_DUE" : "PAID", refundReason, paidAt },
    });
  });
}
