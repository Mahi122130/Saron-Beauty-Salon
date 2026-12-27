import { randomUUID } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import { getDb } from "@/server/db";
import { settlePayment } from "@/server/payments/settle";
import { seedBusinessData } from "@/server/seed";

const db = getDb();
beforeAll(seedBusinessData);

let day = 0;
async function bookingWithPayments(count: number, status: "HELD" | "CANCELLED" = "HELD") {
  const [client, service, stylist] = await Promise.all([
    db.client.create({ data: { name: "Payer", phone: "+251911222555" } }),
    db.service.findFirstOrThrow(),
    db.stylist.findFirstOrThrow(),
  ]);
  const startsAt = new Date(Date.UTC(2033, 0, ++day, 7));
  const booking = await db.booking.create({
    data: {
      reference: randomUUID(), clientId: client.id, serviceId: service.id, stylistId: stylist.id,
      startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000), holdExpiresAt: startsAt, status,
      contactName: "Payer", serviceNames: {}, priceSantim: 50000, depositSantim: 10000, durationMin: 60, locale: "en",
      payments: {
        create: Array.from({ length: count }, () => ({
          purpose: "DEPOSIT" as const, provider: "CHAPA" as const, amountSantim: 10000, txRef: randomUUID(),
        })),
      },
    },
    include: { payments: true },
  });
  return { id: booking.id, refs: booking.payments.map((p) => p.txRef) };
}
const saved = (bookingId: string) =>
  db.payment.findMany({ where: { bookingId }, select: { status: true, refundReason: true, amountSantim: true, paidAt: true } });

test("a second successful payment is saved as REFUND_DUE, not rejected or lost", async () => {
  const { id, refs } = await bookingWithPayments(2);
  expect((await settlePayment(refs[0]!)).status).toBe("PAID");
  expect(await settlePayment(refs[1]!)).toMatchObject({ status: "REFUND_DUE", refundReason: "PAID_TWICE" });
  const payments = await saved(id);
  expect(payments).toHaveLength(2);
  expect(payments.every((p) => p.amountSantim === 10000 && p.paidAt)).toBe(true);
});

test("8 payments succeeding at once: none fail, one is PAID and seven are REFUND_DUE", async () => {
  for (let round = 0; round < 5; round++) {
    const { id, refs } = await bookingWithPayments(8);
    await Promise.all(refs.map((ref) => settlePayment(ref)));
    const statuses = (await saved(id)).map((p) => p.status).sort();
    expect(statuses).toEqual(["PAID", ...Array(7).fill("REFUND_DUE")]);
  }
});

test("the same success reported many times at once counts once", async () => {
  const { id, refs } = await bookingWithPayments(1);
  await Promise.all(Array.from({ length: 8 }, () => settlePayment(refs[0]!)));
  expect((await saved(id)).map((p) => p.status)).toEqual(["PAID"]);
});

test("money for a cancelled booking is saved as REFUND_DUE", async () => {
  const { refs } = await bookingWithPayments(1, "CANCELLED");
  expect(await settlePayment(refs[0]!)).toMatchObject({ status: "REFUND_DUE", refundReason: "BOOKING_NOT_ACTIVE" });
});
