import { randomUUID } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import * as mock from "../../prisma/seed-data";
import { getOwnWorkingHours } from "@/server/stylists";
import { saveOwnContactDetails } from "@/server/clients";
import { getActiveServices } from "@/server/content";
import { getDb } from "@/server/db";
import { consumeRateLimit } from "@/server/rate-limit";
import { seedBusinessData, seedSampleUsers } from "@/server/seed";
import { claimDatabase } from "@/server/startup";

const db = getDb();
beforeAll(async () => {
  await seedBusinessData();
  await seedSampleUsers("a sample password");
});

test("seeding again adds nothing and keeps the owner's changes", async () => {
  const where = { slug: "braids" };
  await db.service.update({ where, data: { priceSantim: 170000 } });
  await seedBusinessData();
  await seedSampleUsers("a sample password");
  expect((await db.service.findUniqueOrThrow({ where })).priceSantim).toBe(170000);
  expect(await db.service.count()).toBe(mock.services.length);
  expect(await db.stylist.count()).toBe(mock.stylists.length);
  await db.service.update({ where, data: { priceSantim: 150000 } });
});

test("services come back in each language", async () => {
  for (const locale of ["en", "am", "om"] as const) {
    expect((await getActiveServices(locale)).map((s) => s.name)).toEqual(mock.services.map((s) => s.texts[locale].name));
  }
});

test("a stylist gets only their own hours; other users get none", async () => {
  const [hanna, client] = await Promise.all(
    ["hanna@example.com", "client@example.com"].map((email) => db.user.findUniqueOrThrow({ where: { email } })),
  );
  expect(await getOwnWorkingHours(hanna!.id)).toHaveLength(7);
  expect(await getOwnWorkingHours(client!.id)).toBeNull();
});

test("saving a phone used by a guest changes and links nothing on the guest", async () => {
  const user = await db.user.findUniqueOrThrow({ where: { email: "client@example.com" } });
  const guest = await db.client.create({ data: { name: "Guest", phone: "+251911222333", email: "guest@example.com" } });
  const result = await saveOwnContactDetails(user, { name: "Sample Client", phone: "+251911222333", locale: "am" });
  expect(result).toBeUndefined();
  expect(await db.client.findUniqueOrThrow({ where: { id: guest.id } })).toEqual(guest);
  expect(await db.client.count({ where: { phone: "+251911222333" } })).toBe(2);
});

test("a second paid deposit on one booking is refused, but can be kept as a refund due", async () => {
  const [client, service, stylist] = await Promise.all([
    db.client.create({ data: { name: "Payer", phone: "+251911222444" } }),
    db.service.findFirstOrThrow(),
    db.stylist.findFirstOrThrow(),
  ]);
  const booking = await db.booking.create({
    data: {
      reference: randomUUID(), clientId: client.id, serviceId: service.id, stylistId: stylist.id,
      startsAt: new Date("2031-01-06T07:00:00Z"), endsAt: new Date("2031-01-06T08:00:00Z"), status: "CONFIRMED",
      contactName: "Payer", contactPhone: "+251911222444", serviceNames: {}, priceSantim: 50000, depositSantim: 10000,
      durationMin: 60, locale: "en",
    },
  });
  const deposit = { bookingId: booking.id, purpose: "DEPOSIT", provider: "CHAPA", amountSantim: 10000 } as const;
  const pay = (status: "PAID" | "REFUND_DUE") => db.payment.create({ data: { ...deposit, txRef: randomUUID(), status } });
  const results = await Promise.allSettled([pay("PAID"), pay("PAID"), pay("PAID")]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await expect(pay("REFUND_DUE")).resolves.toBeDefined();
  await expect(
    db.payment.create({ data: { ...deposit, provider: "MOCK_CHAPA", status: "FAILED", txRef: randomUUID() } }),
  ).rejects.toThrow(/payment_mock_is_test/);
});

test("badly formatted phone numbers cannot be stored", async () => {
  await expect(db.client.create({ data: { name: "X", phone: "0911222333" } })).rejects.toThrow(/client_phone_format/);
});

test("rate limits hold when requests arrive together, and keys are stored hashed", async () => {
  const key = `test:${randomUUID()}@example.com`;
  const results = await Promise.all(Array.from({ length: 25 }, () => consumeRateLimit(key, { window: 60, max: 10 })));
  expect(results.filter((r) => r.allowed)).toHaveLength(10);
  expect(JSON.stringify(await db.rateLimit.findMany())).not.toContain("example.com");
});

test("sample accounts are refused when the database belongs to the live site", async () => {
  await db.databaseInfo.upsert({ where: { id: 1 }, create: { id: 1, appEnv: "live" }, update: { appEnv: "live" } });
  const before = await db.user.count();
  try {
    await expect(seedSampleUsers("a sample password")).rejects.toThrow(/never created on the live site/);
    expect(await db.user.count()).toBe(before);
  } finally {
    await db.databaseInfo.update({ where: { id: 1 }, data: { appEnv: "test" } });
  }
});

test("a database belongs to one environment", async () => {
  await claimDatabase("test");
  await claimDatabase("test");
  await expect(claimDatabase("live")).rejects.toThrow(/belongs to "test"/);
});
