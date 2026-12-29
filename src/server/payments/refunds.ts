import "server-only";
import { getDb } from "../db";
import { logError } from "../log";
import { announceVisit } from "../messages/queue";
import { providerNamed, ProviderRefusal } from "./provider";

/** An answer that has not come after this long will not come any more: the server stopped while it waited. */
const LOST_AFTER_MS = 10 * 60_000;

/** The refund was asked for, but nobody knows whether it was accepted. */
export const lostAnswer = (p: { refundError: string | null; refundRef: string | null; refundAskedAt: Date | null }, now: Date) =>
  p.refundRef === null && p.refundAskedAt !== null && (p.refundError === "UNCONFIRMED" || p.refundAskedAt.getTime() < now.getTime() - LOST_AFTER_MS);

export type RefundResult = "asked" | "notDue" | "alreadyAsked" | "noProvider" | "refused" | "unconfirmed";

/**
 * Asks the payment company to return money that is REFUND_DUE. The caller must have checked that `actorId` is an
 * admin. Two people pressing at once ask only once. When the answer is lost, it is not asked again by itself:
 * the payment is marked UNCONFIRMED, because asking twice could return the money twice. `again` asks once more,
 * after an admin has made sure that the first request did not arrive.
 */
export async function refundPayment(paymentId: string, actorId: string, now = new Date(), again = false): Promise<RefundResult> {
  const db = getDb();
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (payment?.status !== "REFUND_DUE") return "notDue";
  const provider = providerNamed(payment.provider);
  if (!provider) return "noProvider";
  if (payment.refundAskedAt && !(again && lostAnswer(payment, now))) return "alreadyAsked";
  const claimed = await db.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: paymentId, status: "REFUND_DUE", refundRef: null, refundAskedAt: payment.refundAskedAt },
      data: { refundAskedAt: now, refundError: null, checkedAt: null }, // from here on it tells when the refund was last looked at
    });
    if (count === 0) return false;
    await tx.auditLog.create({ data: { actorId, action: "payment.refund", entity: "Payment", entityId: paymentId, changes: { amountSantim: [null, payment.amountSantim] } } });
    return true;
  });
  if (!claimed) return "alreadyAsked";
  try {
    const { refundRef } = await provider.refund({ txRef: payment.txRef, providerRef: payment.providerRef, reference: `${paymentId}-${now.getTime()}` });
    await db.payment.update({ where: { id: paymentId }, data: { refundRef } });
    return "asked";
  } catch (error) {
    logError("payment.refund", error);
    const refused = error instanceof ProviderRefusal;
    await db.payment.update({
      where: { id: paymentId },
      data: refused ? { refundAskedAt: null, refundError: "REFUSED" } : { refundError: "UNCONFIRMED" },
    });
    return refused ? "refused" : "unconfirmed";
  }
}

/** Follows refunds that were asked for until the money is back, or until the provider gives up. */
export async function checkRefund(paymentId: string, now = new Date()) {
  const payment = await getDb().payment.findUnique({ where: { id: paymentId }, include: { booking: true } });
  const provider = payment && providerNamed(payment.provider);
  if (payment?.status !== "REFUND_DUE" || !payment.refundRef || !provider) return;
  await getDb().payment.update({ where: { id: paymentId }, data: { checkedAt: now } });
  const state = await provider.verifyRefund(payment.refundRef);
  if (state === "pending") return;
  await getDb().$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: paymentId, status: "REFUND_DUE", refundRef: payment.refundRef },
      data: state === "refunded" ? { status: "REFUNDED", refundedAt: now } : { refundAskedAt: null, refundRef: null, refundError: "REVERSED" },
    });
    if (count > 0 && state === "refunded") await announceVisit(tx, "refunded", payment.booking, now, payment);
  });
}

export async function checkRefunds(now = new Date()) {
  const open = await getDb().payment.findMany({
    where: { status: "REFUND_DUE", refundRef: { not: null }, OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(now.getTime() - 50_000) } }] },
    orderBy: { checkedAt: { sort: "asc", nulls: "first" } },
    take: 20,
    select: { id: true },
  });
  for (const { id } of open) await checkRefund(id, now).catch((error) => logError("payment.refundStatus", error));
  return { checked: open.length };
}
