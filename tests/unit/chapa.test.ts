import { createHmac } from "node:crypto";
import { describe, expect, test } from "vitest";
import { ChapaProvider } from "@/server/payments/chapa";
import { ProviderRefusal } from "@/server/payments/provider";

type Sent = { url: string; method?: string; headers: Record<string, string>; body: string };
function chapa(status: number, json: unknown) {
  const sent: Sent[] = [];
  const http = (async (url: string, init: RequestInit) => {
    sent.push({ url, method: init.method, headers: init.headers as Record<string, string>, body: String(init.body ?? "") });
    return new Response(JSON.stringify(json), { status });
  }) as typeof fetch;
  return { sent, provider: new ChapaProvider("CHASECK_TEST-key", "hook-secret", http) };
}
const checkout = { txRef: "saron-1", amountSantim: 30050, name: "Almaz", phone: "+251911234567", email: null, locale: "am", returnUrl: "https://example.com/back" };

describe("starting a payment", () => {
  test("sends the amount in birr and the phone number as Chapa wants them", async () => {
    const { provider, sent } = chapa(200, { data: { checkout_url: "https://checkout.chapa.co/checkout/payment/x" } });
    expect(await provider.initialize(checkout)).toEqual({ checkoutUrl: "https://checkout.chapa.co/checkout/payment/x" });
    expect(sent[0]).toMatchObject({ url: "https://api.chapa.co/v1/transaction/initialize", method: "POST", headers: { Authorization: "Bearer CHASECK_TEST-key" } });
    expect(JSON.parse(sent[0]!.body)).toEqual({ amount: "300.50", currency: "ETB", tx_ref: "saron-1", first_name: "Almaz", phone_number: "0911234567", return_url: "https://example.com/back" });
  });
  test.each(["https://evil.example/pay", "http://checkout.chapa.co/x", "https://chapa.co.evil.example/x"])("never sends a client to %s", async (checkout_url) => {
    await expect(chapa(200, { data: { checkout_url } }).provider.initialize(checkout)).rejects.toThrow();
  });
  test("a refusal and a breakdown are told apart, and neither repeats what Chapa said", async () => {
    await expect(chapa(400, { message: "0911234567 is bad" }).provider.initialize(checkout)).rejects.toThrow(new ProviderRefusal("Chapa answered 400"));
    await expect(chapa(500, {}).provider.initialize(checkout)).rejects.not.toBeInstanceOf(ProviderRefusal);
  });
});

describe("looking up a payment", () => {
  const data = { status: "success", amount: "300.50", currency: "ETB", tx_ref: "saron-1", reference: "APx1" };
  test("reads a paid one", async () => {
    expect(await chapa(200, { data }).provider.verify("saron-1")).toEqual({ state: "paid", txRef: "saron-1", amountSantim: 30050, currency: "ETB", providerRef: "APx1" });
  });
  test.each([["pending", "pending"], [null, "pending"], ["failed", "failed"], ["failed/cancelled", "failed"], ["something new", "failed"]])("%s means %s", async (status, state) => {
    expect((await chapa(200, { data: { ...data, status } }).provider.verify("saron-1")).state).toBe(state);
  });
  test("404 means not paid yet, and an outage or an unreadable answer is an error, never a result", async () => {
    expect((await chapa(404, { message: "Payment not paid yet" }).provider.verify("saron-1")).state).toBe("pending");
    await expect(chapa(503, {}).provider.verify("saron-1")).rejects.toThrow();
    await expect(chapa(200, { data: { status: "success" } }).provider.verify("saron-1")).rejects.toThrow();
  });
});

describe("webhooks", () => {
  const body = JSON.stringify({ event: "charge.success", tx_ref: "saron-1", mobile: "0911234567" });
  const hmac = (text: string, secret = "hook-secret") => createHmac("sha256", secret).update(text).digest("hex");
  const read = (headers: Record<string, string>, text = body) => chapa(200, {}).provider.parseWebhook(text, new Headers(headers));
  test("only a signature of this message is accepted", () => {
    expect(read({ "x-chapa-signature": hmac(body) })).toEqual({ event: "charge.success", txRef: "saron-1" });
    expect(read({})).toBeNull();
    expect(read({ "x-chapa-signature": hmac(body, "other") })).toBeNull();
    expect(read({ "x-chapa-signature": hmac(body) }, body.replace("saron-1", "saron-2"))).toBeNull();
    expect(read({ "chapa-signature": hmac("hook-secret") })).toBeNull(); // the same for every message, so it proves nothing
  });
  test("a signed message that makes no sense is accepted but leads to no payment", () => {
    expect(read({ "x-chapa-signature": hmac("nonsense") }, "nonsense")).toEqual({ event: "unreadable", txRef: null });
  });
});

describe("refunds", () => {
  test("use Chapa's own reference and a reference of ours that cannot be used twice", async () => {
    const { provider, sent } = chapa(200, { data: { ref_id: "R1" } });
    expect(await provider.refund({ txRef: "saron-1", providerRef: "APx1", reference: "p1-1" })).toEqual({ refundRef: "R1" });
    expect(sent[0]).toMatchObject({ url: "https://api.chapa.co/v1/refund/APx1", method: "POST", body: "reference=p1-1" });
    await expect(provider.refund({ txRef: "saron-1", providerRef: null, reference: "p1-1" })).rejects.toBeInstanceOf(ProviderRefusal);
  });
  test.each([["initiated", "pending"], ["processing", "pending"], ["refunded", "refunded"], ["reversed", "reversed"]])("%s means %s", async (status, state) => {
    expect(await chapa(200, { data: { status } }).provider.verifyRefund("R1")).toBe(state);
  });
});
