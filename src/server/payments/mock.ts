import "server-only";
import { createHmac } from "node:crypto";
import { getDb } from "../db";
import { getEnv } from "../env";
import { logError } from "../log";
import { ProviderRefusal, type Checkout, type PaymentProvider, type RefundState, type Verified } from "./provider";
import { sameText, signBody } from "./signature";

const secret = () => createHmac("sha256", getEnv().BETTER_AUTH_SECRET).update("mock-chapa").digest("hex");

/** The only pretend part of the website: a payment company in which no money moves. Never runs on the live site. */
export class MockChapaProvider implements PaymentProvider {
  readonly name = "MOCK_CHAPA";
  readonly isTest = true;

  async initialize({ txRef, amountSantim, locale, returnUrl }: Checkout) {
    await getDb().mockCharge.create({ data: { txRef, amountSantim, returnUrl } });
    return { checkoutUrl: `${getEnv().APP_URL}/${locale}/test-checkout/${txRef}` };
  }

  async verify(txRef: string): Promise<Verified> {
    const charge = await getDb().mockCharge.findUnique({ where: { txRef } });
    const state = charge?.status === "success" ? "paid" : charge?.status === "failed" ? "failed" : "pending";
    return { state, txRef, amountSantim: charge?.amountSantim ?? 0, currency: "ETB", providerRef: charge && `mock-${txRef}` };
  }

  parseWebhook(rawBody: string, headers: Headers) {
    if (!sameText(headers.get("x-chapa-signature") ?? "", signBody(secret(), rawBody))) return null;
    const { event, tx_ref } = JSON.parse(rawBody) as { event: string; tx_ref: string };
    return { event, txRef: tx_ref };
  }

  async cancel(txRef: string) {
    await getDb().mockCharge.updateMany({ where: { txRef, status: { in: ["pending", "failed"] } }, data: { status: "cancelled" } });
  }

  async refund({ txRef }: { txRef: string }) {
    const { count } = await getDb().mockCharge.updateMany({ where: { txRef, status: "success" }, data: { status: "refunded" } });
    if (count === 0) throw new ProviderRefusal("Nothing to refund");
    return { refundRef: `refund-${txRef}` };
  }

  async verifyRefund(): Promise<RefundState> {
    return "refunded";
  }
}

/** What pressing a button on the test checkout does: record the outcome and tell the website, as Chapa would. */
export async function finishMockCharge(txRef: string, outcome: "success" | "failed") {
  await getDb().mockCharge.updateMany({ where: { txRef, status: { in: ["pending", "failed"] } }, data: { status: outcome } });
  const body = JSON.stringify({ event: `charge.${outcome}`, tx_ref: txRef, at: new Date().toISOString() });
  try {
    await fetch(`${getEnv().APP_URL}/api/webhooks/mock-chapa`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-chapa-signature": signBody(secret(), body) },
      body,
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    logError("mock.webhook", error); // the payment is also looked up on return and by the job
  }
}
