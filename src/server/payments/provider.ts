import "server-only";
import { getEnv } from "../env";
import { ChapaProvider } from "./chapa";
import { MockChapaProvider } from "./mock";

export type Checkout = {
  txRef: string;
  amountSantim: number;
  name: string;
  /** +251XXXXXXXXX */
  phone: string;
  email: string | null;
  locale: string;
  returnUrl: string;
};
export type Verified = {
  /** "pending" also means that nothing has been paid yet. */
  state: "paid" | "pending" | "failed";
  txRef: string;
  amountSantim: number;
  currency: string;
  /** The provider's own reference, needed for a refund. */
  providerRef: string | null;
};
export type RefundState = "pending" | "refunded" | "reversed";

/** The provider answered and said no. Any other error means that the outcome is not known. */
export class ProviderRefusal extends Error {
  readonly code = "PROVIDER_REFUSED";
}

export interface PaymentProvider {
  readonly name: "MOCK_CHAPA" | "CHAPA";
  /** No real money moves. Such payments are left out of reports. */
  readonly isTest: boolean;
  initialize(checkout: Checkout): Promise<{ checkoutUrl: string }>;
  verify(txRef: string): Promise<Verified>;
  /** Null when the signature is wrong. The content only says which payment to look up, never that it was paid. */
  parseWebhook(rawBody: string, headers: Headers): { event: string; txRef: string | null } | null;
  /** Closes the payment page of an unpaid payment. */
  cancel(txRef: string): Promise<void>;
  /** Asks for the full amount back. The same `reference` never refunds twice. */
  refund(refund: { txRef: string; providerRef: string | null; reference: string }): Promise<{ refundRef: string }>;
  verifyRefund(refundRef: string): Promise<RefundState>;
}

let forTests: PaymentProvider | undefined;
/** For tests. */
export const setPaymentProvider = (provider: PaymentProvider | undefined) => void (forTests = provider);

/** The provider for new payments, or null when only paying at the salon is possible. */
export function getPaymentProvider(): PaymentProvider | null {
  if (forTests) return forTests;
  const { PAYMENT_MODE } = getEnv();
  return PAYMENT_MODE === "disabled" ? null : providerNamed(PAYMENT_MODE === "mock" ? "MOCK_CHAPA" : "CHAPA");
}

/** The provider of an earlier payment. Real ones are still followed up after new deposits have been switched off. */
export function providerNamed(name: string): PaymentProvider | null {
  if (forTests) return forTests.name === name ? forTests : null;
  const env = getEnv();
  if (name === "MOCK_CHAPA") return env.PAYMENT_MODE === "mock" ? new MockChapaProvider() : null;
  if (name !== "CHAPA" || !env.CHAPA_SECRET_KEY || !env.CHAPA_WEBHOOK_SECRET || env.APP_ENV === "demo") return null;
  return new ChapaProvider(env.CHAPA_SECRET_KEY, env.CHAPA_WEBHOOK_SECRET);
}
