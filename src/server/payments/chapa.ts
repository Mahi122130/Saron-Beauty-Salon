import "server-only";
import { z } from "zod";
import { ProviderRefusal, type Checkout, type PaymentProvider, type RefundState, type Verified } from "./provider";
import { sameText, signBody } from "./signature";

const API = "https://api.chapa.co/v1";

const initialized = z.object({ data: z.object({ checkout_url: z.url({ protocol: /^https$/, hostname: /(^|\.)chapa\.co$/ }) }) });
const verified = z.object({
  data: z.object({
    status: z.string().nullable(),
    amount: z.coerce.number(),
    currency: z.string(),
    tx_ref: z.string(),
    reference: z.string().nullish(),
  }),
});
const webhook = z.object({ event: z.string().max(100), tx_ref: z.string().max(200).nullish() });
const refunded = z.object({ data: z.object({ ref_id: z.string().min(1) }) });
const refundStatus = z.object({ data: z.object({ status: z.enum(["initiated", "processing", "refunded", "reversed"]) }) });

/**
 * Follows developer.chapa.co as read on 27 and 29 December 2026. Not yet tried with a real Chapa account:
 * LAUNCH_CHECKLIST.md lists what to confirm before deposits are opened.
 */
export class ChapaProvider implements PaymentProvider {
  readonly name = "CHAPA";
  readonly isTest: boolean;

  constructor(
    private readonly secretKey: string,
    private readonly webhookSecret: string,
    private readonly http: typeof fetch = fetch,
  ) {
    this.isTest = secretKey.startsWith("CHASECK_TEST");
  }

  private async call(method: string, path: string, body?: { json: object } | { form: Record<string, string> }) {
    const response = await this.http(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        ...(body && "json" in body && { "Content-Type": "application/json" }),
      },
      body: body && ("json" in body ? JSON.stringify(body.json) : new URLSearchParams(body.form)),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return { status: response.status, json: (await response.json().catch(() => null)) as unknown };
  }

  /** Chapa's messages can repeat what was sent, so only the status goes into the error. */
  private accept(status: number) {
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) throw new ProviderRefusal(`Chapa answered ${status}`);
    if (status < 200 || status >= 300) throw new Error(`Chapa answered ${status}`);
  }

  async initialize({ txRef, amountSantim, name, phone, email, returnUrl }: Checkout) {
    const { status, json } = await this.call("POST", "/transaction/initialize", {
      json: {
        amount: (amountSantim / 100).toFixed(2),
        currency: "ETB",
        tx_ref: txRef,
        first_name: name,
        phone_number: phone.replace(/^\+251/, "0"),
        ...(email && { email }),
        return_url: returnUrl,
      },
    });
    this.accept(status);
    return { checkoutUrl: initialized.parse(json).data.checkout_url };
  }

  async verify(txRef: string): Promise<Verified> {
    const { status, json } = await this.call("GET", `/transaction/verify/${encodeURIComponent(txRef)}`);
    // Chapa answers 404 for a payment that has not been made yet.
    if (status === 404) return { state: "pending", txRef, amountSantim: 0, currency: "ETB", providerRef: null };
    this.accept(status);
    const { data } = verified.parse(json);
    return {
      state: data.status === "success" ? "paid" : data.status === null || data.status === "pending" ? "pending" : "failed",
      txRef: data.tx_ref,
      amountSantim: Math.round(data.amount * 100),
      currency: data.currency,
      providerRef: data.reference ?? null,
    };
  }

  /** Accepts only a signature of this very message. The other one Chapa sends is the same for every message. */
  parseWebhook(rawBody: string, headers: Headers) {
    const signature = headers.get("x-chapa-signature");
    if (!signature || !sameText(signature.toLowerCase(), signBody(this.webhookSecret, rawBody))) return null;
    try {
      const { event, tx_ref } = webhook.parse(JSON.parse(rawBody));
      return { event, txRef: tx_ref ?? null };
    } catch {
      return { event: "unreadable", txRef: null };
    }
  }

  async cancel(txRef: string) {
    this.accept((await this.call("PUT", `/transaction/cancel/${encodeURIComponent(txRef)}`)).status);
  }

  async refund({ providerRef, reference }: { txRef: string; providerRef: string | null; reference: string }) {
    if (!providerRef) throw new ProviderRefusal("Chapa's reference is missing");
    const { status, json } = await this.call("POST", `/refund/${encodeURIComponent(providerRef)}`, { form: { reference } });
    this.accept(status);
    return { refundRef: refunded.parse(json).data.ref_id };
  }

  async verifyRefund(refundRef: string): Promise<RefundState> {
    const { status, json } = await this.call("GET", `/refund/${encodeURIComponent(refundRef)}/verify`);
    this.accept(status);
    const state = refundStatus.parse(json).data.status;
    return state === "refunded" || state === "reversed" ? state : "pending";
  }
}
