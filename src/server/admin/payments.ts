import "server-only";
import type { Payment, Prisma } from "@/generated/prisma/client";
import type { PaymentStatus, SalonPaymentMethod } from "@/generated/prisma/enums";
import { changeBooking, Refusal } from "../booking/transaction";
import { getDb } from "../db";
import { announceVisit } from "../messages/queue";
import { providerNamed } from "../payments/provider";
import { lostAnswer, refundPayment } from "../payments/refunds";
import type { Admin } from "./access";
import { audit } from "./audit";
import { PAGE_SIZE } from "./clients";

const visit = { booking: { select: { id: true, reference: true, contactName: true, startsAt: true, serviceNames: true } } } as const;

/** What an admin can do about money that has to go back. */
export function refundStep(payment: Pick<Payment, "status" | "refundAskedAt" | "refundRef" | "refundError" | "provider">, now = new Date()) {
  if (payment.status !== "REFUND_DUE") return null;
  if (payment.refundRef) return "waiting" as const; // the payment company is returning it
  if (payment.refundAskedAt) return lostAnswer(payment, now) ? ("unconfirmed" as const) : ("waiting" as const);
  return providerNamed(payment.provider) ? ("ask" as const) : ("byHand" as const);
}

export async function findPayments(_: Admin, { status, page }: { status?: PaymentStatus; page: number }) {
  const where: Prisma.PaymentWhereInput = status ? { status } : { status: { in: ["PAID", "REFUND_DUE", "REFUNDED"] } };
  const rows = await getDb().payment.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE + 1, include: visit });
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

/** Everything that has to go back, the oldest first. Never cut short: each line is somebody's money. */
export const findRefundsDue = (_: Admin) => getDb().payment.findMany({ where: { status: "REFUND_DUE" }, orderBy: { paidAt: "asc" }, include: visit });

/** Asks the payment company. `again` is for an answer that was lost, after the admin has looked there. */
export const askRefund = (admin: Admin, paymentId: string, again = false) => refundPayment(paymentId, admin.id, new Date(), again);

/** Records money that a person has given back, in cash or directly with the payment company. */
export async function recordRefund(admin: Admin, paymentId: string, now = new Date()) {
  return changeBooking<void, "invalid">(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${paymentId} FOR UPDATE`;
    const payment = await tx.payment.findUnique({ where: { id: paymentId }, include: { booking: true } });
    if (payment?.status === "REFUNDED") return;
    const step = payment && refundStep(payment, now);
    if (!payment || !step || step === "waiting") throw new Refusal("invalid");
    await tx.payment.update({ where: { id: paymentId }, data: { status: "REFUNDED", refundedAt: now, refundError: null } });
    if (payment.purpose === "DEPOSIT") await announceVisit(tx, "refunded", payment.booking, now, payment);
    await audit(tx, admin, "payment.refundByHand", "Payment", paymentId, { amountSantim: [null, payment.amountSantim] });
  });
}

export type SalonPayment = { requestId: string; bookingId: string; amountSantim: number; method: SalonPaymentMethod };

/** Money received at the salon. Sending the same form twice records it once. */
export async function recordSalonPayment(admin: Admin, input: SalonPayment, now = new Date()) {
  return changeBooking<void, "invalid">(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${input.bookingId} FOR UPDATE`;
    const booking = await tx.booking.findUnique({ where: { id: input.bookingId } });
    if (!booking || !["CONFIRMED", "COMPLETED"].includes(booking.status)) throw new Refusal("invalid");
    const txRef = `salon-${input.requestId}`;
    if (await tx.payment.findUnique({ where: { txRef } })) return;
    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id, purpose: "BALANCE", provider: "SALON", salonMethod: input.method, txRef, amountSantim: input.amountSantim,
        status: "PAID", paidAt: now, recordedById: admin.id,
      },
    });
    await audit(tx, admin, "payment.record", "Payment", payment.id, { amountSantim: [null, input.amountSantim] });
  });
}

/** For a payment recorded by mistake. The line stays, marked as cancelled. */
export async function removeSalonPayment(admin: Admin, paymentId: string) {
  return changeBooking<string, "invalid">(async (tx) => {
    const { count } = await tx.payment.updateMany({ where: { id: paymentId, provider: "SALON", status: "PAID" }, data: { status: "CANCELLED" } });
    if (count === 0) throw new Refusal("invalid");
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    await audit(tx, admin, "payment.remove", "Payment", paymentId, { amountSantim: [payment.amountSantim, null] });
    return payment.bookingId;
  });
}
