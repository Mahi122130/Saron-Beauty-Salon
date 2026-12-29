import "server-only";
import { randomUUID } from "node:crypto";
import type { Payment, Prisma } from "@/generated/prisma/client";
import { depositFor } from "@/lib/deposit";
import { getDb } from "../db";
import { getEnv } from "../env";
import { logError } from "../log";
import { getPaymentProvider, providerNamed, ProviderRefusal, type Verified } from "./provider";
import { markRefundDue, settlePayment } from "./settle";

const MINUTE = 60_000;
const MAX_ATTEMPTS = 5;
/** Money can arrive late, also for a payment that looked finished. Every payment is followed for this long. */
const FOLLOW_MS = 24 * 60 * MINUTE;

/** The deposit terms on offer, or null when visits can only be paid at the salon. */
export async function getDepositOffer() {
  const provider = getPaymentProvider();
  if (!provider) return null;
  const s = await getDb().siteSettings.findUnique({ where: { id: 1 } });
  if (!s?.depositsEnabled || s.depositPercent <= 0) return null;
  const { changeCutoffMin, refundBeforeCutoff, refundAfterCutoff, refundNoShow } = s;
  return {
    isTest: provider.isTest,
    amountFor: (priceSantim: number) => depositFor(priceSantim, s.depositPercent),
    terms: { changeCutoffMin, refundBeforeCutoff, refundAfterCutoff, refundNoShow },
  };
}

/** Opens a payment page for a held visit and returns its address, or null when that is not possible now. */
export async function startDeposit(bookingId: string, now = new Date()): Promise<string | null> {
  const provider = getPaymentProvider();
  if (!provider) return null;
  const begun = await getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${bookingId} FOR UPDATE`;
    const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: { payments: { where: { purpose: "DEPOSIT" } } } });
    if (booking?.status !== "HELD" || booking.holdExpiresAt! <= now || !booking.contactPhone) return null;
    const open = booking.payments.find((p) => p.status === "PENDING" && p.checkoutUrl && p.provider === provider.name);
    if (open?.checkoutUrl) return { url: open.checkoutUrl, payment: null };
    if (booking.payments.length >= MAX_ATTEMPTS) return null;
    const payment = await tx.payment.create({
      data: { bookingId, purpose: "DEPOSIT", provider: provider.name, isTest: provider.isTest, amountSantim: booking.depositSantim, txRef: `saron-${randomUUID()}` },
    });
    return { url: null, payment, booking: { ...booking, contactPhone: booking.contactPhone } };
  });
  if (!begun) return null;
  if (!begun.payment) return begun.url;

  // Outside the transaction, so that a slow answer never keeps the calendar locked.
  const { payment, booking } = begun;
  try {
    const { checkoutUrl } = await provider.initialize({
      txRef: payment.txRef,
      amountSantim: payment.amountSantim,
      name: booking.contactName,
      phone: booking.contactPhone,
      email: booking.contactEmail,
      locale: booking.locale,
      returnUrl: `${getEnv().APP_URL}/${booking.locale}/book/confirmation/${booking.reference}`,
    });
    await getDb().payment.update({ where: { id: payment.id }, data: { checkoutUrl } });
    return checkoutUrl;
  } catch (error) {
    logError("payment.initialize", error);
    await getDb().payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
    return null;
  }
}

/** Money that does not match what was asked for never books a visit, but is kept on record to be returned. */
async function recordMismatch(payment: Payment, found: Verified) {
  await getDb().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${payment.bookingId} FOR UPDATE`;
    const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    if (["PAID", "REFUND_DUE", "REFUNDED"].includes(current.status)) return;
    await tx.payment.update({ where: { id: payment.id }, data: { ...(found.amountSantim > 0 && { amountSantim: found.amountSantim }), currency: found.currency } });
    await markRefundDue(tx, payment, "MISMATCH", { paidAt: new Date(), providerRef: found.providerRef });
  });
}

/** Asks the provider about one payment and acts on the answer. Safe to repeat, from any number of places at once. */
export async function checkPayment(txRef: string, now = new Date()) {
  const db = getDb();
  const payment = await db.payment.findUnique({ where: { txRef }, include: { booking: { select: { status: true, holdExpiresAt: true } } } });
  if (!payment || payment.purpose !== "DEPOSIT" || ["PAID", "REFUND_DUE", "REFUNDED"].includes(payment.status)) return;
  const provider = providerNamed(payment.provider);
  if (!provider) return;
  await db.payment.update({ where: { txRef }, data: { checkedAt: now } });

  const found = await provider.verify(txRef);
  if (found.state === "paid") {
    const matches = found.txRef === txRef && found.currency === payment.currency && found.amountSantim === payment.amountSantim;
    await (matches ? settlePayment(txRef, now, found.providerRef) : recordMismatch(payment, found));
    return;
  }
  if (payment.status !== "PENDING") return;
  const stillHeld = payment.booking.status === "HELD" && payment.booking.holdExpiresAt! > now;
  if (stillHeld && found.state === "pending") return;
  if (!stillHeld) {
    // The time is gone, so the payment page is closed before someone pays for nothing.
    await provider.cancel(txRef).catch((error) => {
      if (!(error instanceof ProviderRefusal)) logError("payment.cancel", error);
    });
  }
  const status = found.state === "failed" ? "FAILED" : payment.booking.status === "CANCELLED" ? "CANCELLED" : "EXPIRED";
  await db.payment.updateMany({ where: { txRef, status: "PENDING" }, data: { status } });
}

const UNPAID: Prisma.PaymentWhereInput = { purpose: "DEPOSIT", status: { in: ["PENDING", "FAILED", "CANCELLED", "EXPIRED"] } };

/** When someone looks at a visit that waits for its deposit, the answer is fetched at once. */
export async function checkBookingPayments(bookingId: string, now = new Date()) {
  const payments = await getDb().payment.findMany({
    where: { bookingId, ...UNPAID, booking: { status: { in: ["HELD", "EXPIRED"] } }, OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(now.getTime() - 3000) } }] },
    orderBy: { createdAt: "desc" },
    take: MAX_ATTEMPTS,
    select: { txRef: true },
  });
  await Promise.all(payments.map(({ txRef }) => checkPayment(txRef, now).catch((error) => logError("payment.check", error))));
}

/** Finds payments whose result never reached the website. Open ones every minute, finished ones now and then. */
export async function reconcilePayments(now = new Date()) {
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const due = await getDb().payment.findMany({
    where: {
      ...UNPAID,
      provider: { not: "SALON" },
      createdAt: { gt: ago(FOLLOW_MS) },
      OR: [
        { checkedAt: null },
        { OR: [{ status: "PENDING" }, { booking: { status: "HELD" } }], checkedAt: { lt: ago(50_000) } },
        { checkedAt: { lt: ago(30 * MINUTE) } },
      ],
    },
    orderBy: { checkedAt: { sort: "asc", nulls: "first" } },
    take: 50,
    select: { txRef: true },
  });
  const queue = [...due];
  let failed = 0;
  const work = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      await checkPayment(next.txRef, now).catch((error) => {
        failed++;
        logError("payment.reconcile", error);
      });
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  return { checked: due.length, failed };
}
