import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { addDays, addisDate } from "@/lib/slots";
import { createBooking } from "@/server/booking/create";
import { manageToken } from "@/server/booking/link";
import { cancelVisit, moveVisit, openManageLink } from "@/server/booking/manage";
import { findSlots } from "@/server/booking/slots";
import { getDb } from "@/server/db";
import { setEmailAdapter, type Email } from "@/server/email/adapter";
import { releaseExpiredHolds } from "@/server/jobs";
import { sendDueMessages } from "@/server/messages/send";
import { checkBookingPayments, checkPayment, getDepositOffer, reconcilePayments, startDeposit } from "@/server/payments/deposits";
import { ProviderRefusal, setPaymentProvider, type PaymentProvider, type RefundState, type Verified } from "@/server/payments/provider";
import { checkRefunds, refundPayment } from "@/server/payments/refunds";
import { settlePayment } from "@/server/payments/settle";
import { receiveWebhook } from "@/server/payments/webhook";
import { seedBusinessData } from "@/server/seed";

const db = getDb();
const MIN = 60_000;
let service: { id: string; priceSantim: number };
let nardos: string;
let inbox: Email[] = [];

/** A payment company whose answers the tests decide. */
const bank = {
  answers: new Map<string, Partial<Verified>>(),
  cancelled: [] as string[],
  refunds: [] as string[],
  refundState: "pending" as RefundState,
  fail: {} as Partial<Record<"initialize" | "verify" | "refund", Error>>,
};
const provider: PaymentProvider = {
  name: "CHAPA",
  isTest: true,
  initialize: async ({ txRef }) => {
    if (bank.fail.initialize) throw bank.fail.initialize;
    return { checkoutUrl: `https://pay.example/${txRef}` };
  },
  verify: async (txRef) => {
    if (bank.fail.verify) throw bank.fail.verify;
    return { state: "pending", txRef, amountSantim: 30000, currency: "ETB", providerRef: `AP-${txRef}`, ...bank.answers.get(txRef) };
  },
  parseWebhook: (body, headers) => (headers.get("x-ok") ? { event: "charge.success", txRef: (JSON.parse(body) as { ref: string }).ref } : null),
  cancel: async (txRef) => void bank.cancelled.push(txRef),
  refund: async ({ reference }) => {
    bank.refunds.push(reference);
    if (bank.fail.refund) throw bank.fail.refund;
    return { refundRef: `R-${reference}` };
  },
  verifyRefund: async () => bank.refundState,
};

beforeAll(async () => {
  await seedBusinessData();
  await db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: true, email: "salon@example.com" } });
  service = await db.service.findUniqueOrThrow({ where: { slug: "braids" } });
  nardos = (await db.stylist.findUniqueOrThrow({ where: { slug: "nardos" } })).id;
  setPaymentProvider(provider);
  setEmailAdapter({ send: async (email) => void inbox.push(email) });
});
afterAll(async () => {
  setPaymentProvider(undefined);
  setEmailAdapter(undefined);
  await clear();
  await db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: false, email: null } });
});
const clear = async () => {
  await db.message.deleteMany();
  await db.webhookEvent.deleteMany();
  await db.payment.deleteMany({ where: { booking: { contactName: "Depositor" } } });
  await db.booking.deleteMany({ where: { contactName: "Depositor" } });
};
beforeEach(async () => {
  await clear();
  inbox = [];
  Object.assign(bank, { answers: new Map(), cancelled: [], refunds: [], refundState: "pending", fail: {} });
});

const now = new Date();
/** Ten days from now, or eleven when that is a Sunday, which has shorter hours. */
const DAY = [10, 11].map((n) => addDays(addisDate(now), n)).find((d) => new Date(d).getUTCDay() !== 0)!;
const later = (minutes: number) => new Date(now.getTime() + minutes * MIN);
let phones = 0;
/** Each visit starts at 11:00 on that day, so that several compete for one time. */
async function hold({ email = "almaz@example.com", deposit = true, minutes = 11 * 60, at = now } = {}) {
  const result = await createBooking({
    requestId: randomUUID(), serviceId: service.id, stylistId: nardos, date: DAY, minutes, priceSantim: service.priceSantim,
    name: "Depositor", phone: `+2517${String(10_000_000 + phones++)}`, email: email || undefined, locale: "en", now: at, ...(deposit && { depositSantim: 30000 }),
  });
  if (!result.ok) throw new Error(result.reason);
  return result.value.id;
}
async function held(options?: Parameters<typeof hold>[0]) {
  const id = await hold(options);
  await startDeposit(id, options?.at ?? now);
  const payment = await db.payment.findFirstOrThrow({ where: { bookingId: id } });
  return { id, txRef: payment.txRef, paymentId: payment.id };
}
const booking = (id: string) => db.booking.findUniqueOrThrow({ where: { id } });
const payments = (id: string) => db.payment.findMany({ where: { bookingId: id }, orderBy: { createdAt: "asc" } });
const pays = (txRef: string, answer: Partial<Verified> = {}) => bank.answers.set(txRef, { state: "paid", ...answer });
const mails = async (id: string) => (await db.message.findMany({ where: { bookingId: id }, orderBy: { template: "asc" } })).map((m) => `${m.template}:${m.status}`);

describe("paying a deposit", () => {
  test("a paid deposit books the visit, tells the client once and plans one reminder", async () => {
    const { id, txRef } = await held();
    expect(await booking(id)).toMatchObject({ status: "HELD", depositSantim: 30000 });
    expect(await mails(id)).toEqual([]);
    pays(txRef);
    await Promise.all(Array.from({ length: 6 }, () => checkPayment(txRef, later(1))));
    expect(await booking(id)).toMatchObject({ status: "CONFIRMED", holdExpiresAt: null });
    expect(await payments(id)).toMatchObject([{ status: "PAID", providerRef: `AP-${txRef}`, isTest: true, paidAt: later(1) }]);
    expect(await mails(id)).toEqual(["booked:QUEUED", "reminder:QUEUED"]);
  });

  test("opening the payment page twice gives the same page, and a failed payment gives a new one", async () => {
    const { id, txRef } = await held();
    expect(await startDeposit(id, now)).toBe(`https://pay.example/${txRef}`);
    bank.answers.set(txRef, { state: "failed" });
    await checkPayment(txRef, later(1));
    expect(await openManageLink(manageToken(await booking(id)), "en", later(1))).toMatchObject({ status: "HELD", deposit: { lastFailed: true } });
    expect(await startDeposit(id, later(1))).not.toBe(`https://pay.example/${txRef}`);
    expect((await payments(id)).map((p) => p.status)).toEqual(["FAILED", "PENDING"]);
    // The client pays both after all: one counts and the other goes back.
    for (const p of await payments(id)) pays(p.txRef);
    await reconcilePayments(later(3));
    expect((await payments(id)).map((p) => p.status).sort()).toEqual(["PAID", "REFUND_DUE"]);
  });

  test("when the payment page cannot be opened, the time stays held and it can be tried again", async () => {
    const id = await hold();
    bank.fail.initialize = new Error("offline");
    expect(await startDeposit(id, now)).toBeNull();
    bank.fail = {};
    expect(await startDeposit(id, now)).toMatch(/^https:/);
    expect(await booking(id)).toMatchObject({ status: "HELD" });
    expect(await startDeposit(id, later(10))).toBeNull(); // no longer held
  });

  test("nothing but the full amount, in birr and for this payment, books a visit; other money is kept to be returned", async () => {
    for (const [i, wrong] of [{ amountSantim: 29999 }, { currency: "USD" }, { txRef: "another" }].entries()) {
      const { id, txRef } = await held({ minutes: (9 + i * 3) * 60 });
      pays(txRef, wrong);
      await checkPayment(txRef);
      expect((await booking(id)).status).toBe("HELD");
      expect(await payments(id)).toMatchObject([{ status: "REFUND_DUE", refundReason: "MISMATCH", amountSantim: wrong.amountSantim ?? 30000, currency: wrong.currency ?? "ETB" }]);
    }
  });

  test("deposits are offered only with a provider and the setting", async () => {
    expect((await getDepositOffer())?.amountFor(150000)).toBe(30000);
    await db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: false } });
    expect(await getDepositOffer()).toBeNull();
    await db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: true } });
    setPaymentProvider(undefined); // the test settings say "disabled"
    try {
      expect(await getDepositOffer()).toBeNull();
      expect((await receiveWebhook("MOCK_CHAPA", new Request("http://x", { method: "POST", body: "{}" }))).status).toBe(404);
    } finally {
      setPaymentProvider(provider);
    }
  });
});

describe("late money", () => {
  test("a hold that nobody paid is released and its payment page closed", async () => {
    const { id, txRef } = await held();
    await reconcilePayments(later(5));
    expect(await booking(id)).toMatchObject({ status: "HELD" });
    await reconcilePayments(later(10));
    expect(await releaseExpiredHolds(later(10))).toEqual({ released: 1 });
    expect(await booking(id)).toMatchObject({ status: "EXPIRED" });
    expect([bank.cancelled, (await payments(id))[0]!.status]).toEqual([[txRef], "EXPIRED"]);
  });

  test("paid after the hold ended: the visit is booked if the time is still free", async () => {
    const { id, txRef } = await held();
    await reconcilePayments(later(10));
    await releaseExpiredHolds(later(10));
    pays(txRef);
    await reconcilePayments(later(41));
    expect([(await booking(id)).status, (await payments(id))[0]!.status]).toEqual(["CONFIRMED", "PAID"]);
  });

  test("paid after someone else took the time: the money is due back, the salon is told and the other visit stays", async () => {
    const first = await held();
    const second = await hold({ at: later(11), deposit: false });
    pays(first.txRef);
    await checkBookingPayments(first.id, later(12));
    expect(await payments(first.id)).toMatchObject([{ status: "REFUND_DUE", refundReason: "BOOKING_NOT_ACTIVE", amountSantim: 30000 }]);
    expect([(await booking(first.id)).status, (await booking(second)).status]).toEqual(["EXPIRED", "CONFIRMED"]);
    expect(await mails(first.id)).toEqual(["refundDue:QUEUED"]);
  });

  test("late money and a new client racing for the time: one visit, and no money lost, 10 rounds in a row", async () => {
    for (let round = 0; round < 10; round++) {
      await clear();
      const late = await held();
      const [paid, other] = await Promise.allSettled([settlePayment(late.txRef, later(11)), hold({ at: later(11), deposit: false })]);
      expect(paid.status).toBe("fulfilled");
      const kept = (await booking(late.id)).status === "CONFIRMED";
      expect([kept, other.status === "fulfilled"].filter(Boolean)).toHaveLength(1);
      expect((await payments(late.id))[0]!.status).toBe(kept ? "PAID" : "REFUND_DUE");
    }
  });

  test("paid on the last moment, while the visit was being cancelled: the money is due back", async () => {
    const { id, txRef } = await held();
    await cancelVisit(manageToken(await booking(id)), later(1));
    await reconcilePayments(later(2));
    expect([bank.cancelled, (await payments(id))[0]!.status]).toEqual([[txRef], "CANCELLED"]);
    pays(txRef);
    await reconcilePayments(later(40));
    expect((await payments(id))[0]).toMatchObject({ status: "REFUND_DUE" });
  });

  test("an outage of the provider changes nothing, and does not stop the other payments", async () => {
    const { id, txRef } = await held();
    bank.fail.verify = new Error("offline");
    expect(await reconcilePayments(later(1))).toEqual({ checked: 1, failed: 1 });
    expect((await payments(id))[0]!.status).toBe("PENDING");
    bank.fail = {};
    pays(txRef);
    await reconcilePayments(later(2));
    expect((await booking(id)).status).toBe("CONFIRMED");
  });
});

describe("webhooks", () => {
  const send = (ref: string, ok = true) => receiveWebhook("CHAPA", new Request("http://x", { method: "POST", body: JSON.stringify({ ref }), headers: ok ? { "x-ok": "1" } : {} }));

  test("the message is never believed: only the provider's own answer books the visit", async () => {
    const { id, txRef } = await held();
    expect((await send(txRef, false)).status).toBe(401);
    expect(await db.webhookEvent.count()).toBe(0);
    expect((await send(txRef)).status).toBe(200);
    expect((await booking(id)).status).toBe("HELD");
  });

  test("the same message ten times at once changes things once", async () => {
    const { id, txRef } = await held();
    pays(txRef);
    const answers = await Promise.all(Array.from({ length: 10 }, () => send(txRef)));
    expect(new Set(answers.map((a) => a.status))).toEqual(new Set([200]));
    expect((await payments(id)).map((p) => p.status)).toEqual(["PAID"]);
    expect(await mails(id)).toEqual(["booked:QUEUED", "reminder:QUEUED"]);
    expect(await db.webhookEvent.findMany()).toMatchObject([{ txRef, error: null, processedAt: expect.any(Date) }]);
  });

  test("when the check fails the provider is asked to send it again, and an unknown payment is only noted", async () => {
    const { id, txRef } = await held();
    pays(txRef);
    bank.fail.verify = new Error("offline");
    expect((await send(txRef)).status).toBe(500);
    bank.fail = {};
    expect((await send(txRef)).status).toBe(200);
    expect((await booking(id)).status).toBe("CONFIRMED");
    expect((await send("nobody")).status).toBe(200);
    expect(await db.webhookEvent.findFirst({ where: { txRef: "nobody" } })).toMatchObject({ error: "UNKNOWN_PAYMENT" });
  });

  test("a message that is too large is refused", async () => {
    expect((await receiveWebhook("CHAPA", new Request("http://x", { method: "POST", body: "x".repeat(70_000), headers: { "x-ok": "1" } }))).status).toBe(413);
  });
});

describe("cancelling and returning money", () => {
  const paidVisit = async () => {
    const visit = await held();
    pays(visit.txRef);
    await checkPayment(visit.txRef);
    return visit;
  };
  const admin = async () => (await db.user.upsert({ where: { email: "refunds@example.com" }, update: {}, create: { id: randomUUID(), name: "Admin", email: "refunds@example.com", role: "ADMIN" } })).id;

  test("cancelled in time: due back. With terms that say no: kept. The saved terms count, not today's settings", async () => {
    const yes = await paidVisit();
    await cancelVisit(manageToken(await booking(yes.id)));
    expect(await payments(yes.id)).toMatchObject([{ status: "REFUND_DUE", refundReason: "CANCELLED_IN_TIME" }]);
    expect(await mails(yes.id)).toEqual(["booked:QUEUED", "cancelled:QUEUED", "refundDue:QUEUED", "reminder:CANCELLED"]);

    await db.siteSettings.update({ where: { id: 1 }, data: { refundBeforeCutoff: false } });
    const no = await paidVisit().finally(() => db.siteSettings.update({ where: { id: 1 }, data: { refundBeforeCutoff: true } }));
    await cancelVisit(manageToken(await booking(no.id)));
    expect(await payments(no.id)).toMatchObject([{ status: "PAID" }]);
  });

  test("a refund is asked for once, followed until the money is back, and then the client is told", async () => {
    const { id, paymentId } = await paidVisit();
    const actor = await admin();
    expect(await refundPayment(paymentId, actor)).toBe("notDue");
    await cancelVisit(manageToken(await booking(id)));
    const results = await Promise.all(Array.from({ length: 5 }, () => refundPayment(paymentId, actor)));
    expect(results.sort()).toEqual([...Array(4).fill("alreadyAsked"), "asked"]);
    expect(bank.refunds).toHaveLength(1);
    expect(await db.auditLog.count({ where: { entityId: paymentId, actorId: actor, action: "payment.refund" } })).toBe(1);
    await checkRefunds(later(5));
    expect((await payments(id))[0]!.status).toBe("REFUND_DUE");
    bank.refundState = "refunded";
    await checkRefunds(later(6));
    await checkRefunds(later(8));
    expect((await payments(id))[0]).toMatchObject({ status: "REFUNDED", refundedAt: later(6) });
    expect((await mails(id)).filter((m) => m.startsWith("refunded"))).toEqual(["refunded:QUEUED"]);
  });

  test("a refused or reversed refund can be asked again; one whose answer was lost cannot, because it may have worked", async () => {
    const { id, paymentId } = await paidVisit();
    const actor = await admin();
    await cancelVisit(manageToken(await booking(id)));
    bank.fail.refund = new ProviderRefusal("no balance");
    expect(await refundPayment(paymentId, actor)).toBe("refused");
    expect((await payments(id))[0]).toMatchObject({ status: "REFUND_DUE", refundError: "REFUSED", refundAskedAt: null });
    bank.fail = {};
    expect(await refundPayment(paymentId, actor)).toBe("asked");
    bank.refundState = "reversed";
    await checkRefunds(later(5));
    expect((await payments(id))[0]).toMatchObject({ status: "REFUND_DUE", refundError: "REVERSED" });
    bank.fail.refund = new Error("timeout");
    expect(await refundPayment(paymentId, actor)).toBe("unconfirmed");
    bank.fail = {};
    expect(await refundPayment(paymentId, actor)).toBe("alreadyAsked");
    expect((await payments(id))[0]).toMatchObject({ status: "REFUND_DUE", refundError: "UNCONFIRMED" });
  });
});

describe("emails", () => {
  const plain = () => hold({ deposit: false });

  test("a booking without an address queues nothing", async () => {
    expect(await mails(await hold({ email: "", deposit: false }))).toEqual([]);
  });

  test("the client gets the details and a working private link, which is stored nowhere", async () => {
    const id = await plain();
    expect(await sendDueMessages(now)).toEqual({ taken: 1, failed: 0 });
    expect(inbox).toHaveLength(1);
    const token = manageToken(await booking(id));
    expect(inbox[0]).toMatchObject({ to: "almaz@example.com", subject: expect.stringContaining("Your visit is booked") });
    for (const text of ["Hello Depositor", "Braids", "11:00", "Nardos", (await booking(id)).reference, token]) expect(inbox[0]!.text).toContain(text);
    expect(JSON.stringify(await db.message.findMany())).not.toContain(token.split(".")[2]);
  });

  test("the reminder goes out a day before, once, even when two jobs run together", async () => {
    const { startsAt } = await booking(await plain());
    await sendDueMessages(now);
    inbox = [];
    const dayBefore = new Date(startsAt.getTime() - 24 * 60 * MIN);
    await sendDueMessages(new Date(dayBefore.getTime() - 1));
    expect(inbox).toEqual([]);
    await Promise.all([sendDueMessages(dayBefore), sendDueMessages(dayBefore), sendDueMessages(dayBefore)]);
    expect(inbox.map((m) => m.subject.split(":")[0])).toEqual(["Reminder"]);
  });

  test("after moving away and back there is one reminder for the final time, and no news about the old one", async () => {
    const id = await plain();
    const token = manageToken(await booking(id));
    for (const [i, minutes] of [14 * 60, 11 * 60].entries()) expect(await moveVisit(token, { stylistId: nardos, date: DAY, minutes }, later(i + 1))).toMatchObject({ ok: true });
    const reminders = await db.message.findMany({ where: { bookingId: id, template: "reminder" } });
    expect(reminders.map((r) => r.status).sort()).toEqual(["CANCELLED", "QUEUED"]);
    await sendDueMessages(later(3));
    // "Booked" is true again for the original time; the move to 14:00 is not.
    expect(inbox.map((m) => m.text.includes("2:00"))).not.toContain(true);
    inbox = [];
    await sendDueMessages(new Date((await booking(id)).startsAt.getTime() - 60 * MIN));
    expect(inbox).toHaveLength(1);
  });

  test("a visit changed behind the queue's back gets no wrong message", async () => {
    const id = await plain();
    await db.booking.update({ where: { id }, data: { status: "CANCELLED" } });
    await sendDueMessages(new Date((await booking(id)).startsAt.getTime() - 60 * MIN));
    expect(inbox).toEqual([]);
    expect(await mails(id)).toEqual(["booked:CANCELLED", "reminder:CANCELLED"]);
  });

  test("a failed email is tried again later, given up after the last try, and its error keeps no address", async () => {
    const id = await plain();
    setEmailAdapter({ send: async () => Promise.reject(Object.assign(new Error("550 almaz@example.com unknown"), { code: "EENVELOPE" })) });
    try {
      let at = now;
      for (const wait of [1, 5, 30, 120, 720]) {
        expect(await sendDueMessages(at)).toEqual({ taken: 1, failed: 1 });
        expect(await sendDueMessages(new Date(at.getTime() + wait * MIN - 1))).toMatchObject({ taken: 0 });
        at = new Date(at.getTime() + wait * MIN);
      }
      await sendDueMessages(at);
    } finally {
      setEmailAdapter({ send: async (email) => void inbox.push(email) });
    }
    const booked = await db.message.findFirstOrThrow({ where: { bookingId: id, template: "booked" } });
    expect(booked).toMatchObject({ status: "FAILED", attempts: 6, lastError: "Error EENVELOPE" });
  });
});

test("a held time is not offered, and is offered again once released", async () => {
  const id = await hold();
  const free = async (at: Date) =>
    (await findSlots(db, { stylistIds: [nardos], durationMin: 180, now: at, date: DAY })).some((s) => s.minutes === 11 * 60);
  expect([await free(later(9)), await free(later(10))]).toEqual([false, true]);
  await releaseExpiredHolds(later(10));
  expect((await booking(id)).status).toBe("EXPIRED");
});
