import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { addisTime } from "@/lib/slots";
import type { Admin } from "@/server/admin/access";
import { findClients, getClient, mergeClients, saveClient } from "@/server/admin/clients";
import { isBackupLate } from "@/server/admin/overview";
import { createUserWithPassword } from "@/server/auth/create-user";
import { createBooking, type NewBooking } from "@/server/booking/create";
import { manageToken } from "@/server/booking/link";
import { openManageLink } from "@/server/booking/manage";
import { getDb } from "@/server/db";
import { eraseClient, forgetOldData, monthsBefore, NO_NAME } from "@/server/privacy";
import { seedBusinessData, seedSampleUsers } from "@/server/seed";
import { sampleAdmin } from "./admin-user";

const db = getDb();
const OLD = "2020-03-03"; // long ago, so that the real clock decides what is old
const then = addisTime("2020-03-01", 9 * 60);
const mine = { startsAt: { lt: addisTime("2021-01-01") } };
let admin: Admin;
let braids: { id: string; priceSantim: number };
let stylists: string[];

const clear = async () => {
  await db.payment.deleteMany({ where: { booking: mine } });
  await db.message.deleteMany({ where: { booking: mine } });
  await db.booking.deleteMany({ where: mine });
  await db.auditLog.deleteMany();
  await db.client.updateMany({ where: { createdAt: then }, data: { mergedIntoId: null } });
  await db.client.deleteMany({ where: { createdAt: then } });
  await db.siteSettings.update({ where: { id: 1 }, data: { keepClientsMonths: null } });
};
beforeAll(async () => {
  await seedBusinessData();
  await seedSampleUsers("a sample password");
  admin = await sampleAdmin();
  braids = await db.service.findUniqueOrThrow({ where: { slug: "braids" } });
  stylists = (await db.stylist.findMany({ where: { services: { some: { serviceId: braids.id } } } })).map((s) => s.id);
});
beforeEach(clear);
afterAll(clear);

let n = 0;
async function visit(extra: Partial<NewBooking> = {}) {
  n++;
  const made = await createBooking({
    requestId: randomUUID(), serviceId: braids.id, stylistId: stylists[0]!, date: OLD, minutes: 9 * 60, priceSantim: braids.priceSantim,
    name: `Secret Name ${n}`, phone: `+2519788800${String(n).padStart(2, "0")}`, email: `secret${n}@example.com`, note: "secret note", locale: "en", now: then, ...extra,
  });
  if (!made.ok) throw new Error(made.reason);
  const booking = await db.booking.findUniqueOrThrow({ where: { id: made.value.id } });
  await db.client.update({ where: { id: booking.clientId }, data: { createdAt: then, notes: "secret note" } });
  return booking;
}
/** Everything the database holds, as text. */
async function everything() {
  const tables = await Promise.all([db.client.findMany(), db.booking.findMany(), db.message.findMany(), db.user.findMany(), db.session.findMany(), db.auditLog.findMany(), db.payment.findMany(), db.account.findMany()]);
  return JSON.stringify(tables);
}
const pay = (bookingId: string, status: "PAID" | "REFUND_DUE") =>
  db.payment.create({ data: { bookingId, purpose: "BALANCE", provider: "SALON", salonMethod: "CASH", txRef: randomUUID(), amountSantim: 150_000, status, paidAt: then } });

describe("deleting a client's details", () => {
  test("nothing that names the person is left, also from merged records, but the visit and the money are", async () => {
    const first = await visit();
    const second = await visit({ stylistId: stylists[1] });
    await pay(first.id, "PAID");
    await saveClient(admin, first.clientId, { name: "Secret Name", phone: "+251978880099", email: "secret@example.com", locale: "en", notes: "a secret note" });
    expect((await mergeClients(admin, first.clientId, second.clientId)).ok).toBe(true);
    const link = manageToken(first);
    expect(await everything()).toContain("ecret");

    expect((await eraseClient(admin, first.clientId)).ok).toBe(true);
    const left = await everything();
    expect(left.toLowerCase()).not.toContain("secret");
    expect(left).not.toContain("97888");
    expect(await openManageLink(link, "en")).toBeNull();
    const visits = await db.booking.findMany({ where: { id: { in: [first.id, second.id] } }, include: { payments: true } });
    expect(visits.map((v) => [v.contactName, v.contactPhone, v.priceSantim])).toEqual([[NO_NAME, null, braids.priceSantim], [NO_NAME, null, braids.priceSantim]]);
    expect(visits.flatMap((v) => v.payments)).toHaveLength(1);
    expect(await getClient(admin, first.clientId)).toMatchObject({ name: NO_NAME, phone: null });
    expect((await findClients(admin, { q: NO_NAME })).rows.filter((c) => c.name === NO_NAME)).toEqual([]);
    expect(await db.auditLog.count({ where: { action: "client.erase", entityId: first.clientId, actorId: admin.id } })).toBe(1);

    expect(await eraseClient(admin, first.clientId)).toMatchObject({ ok: false, reason: "invalid" });
    expect(await saveClient(admin, first.clientId, { name: "Back", phone: "+251978880099", email: null, locale: "en", notes: null })).toMatchObject({ ok: false });
  });

  test("it waits for a coming visit and for money that has to go back", async () => {
    const booking = await visit();
    expect(await eraseClient(admin, booking.clientId, then)).toMatchObject({ ok: false, reason: "stillNeeded" });
    const due = await pay(booking.id, "REFUND_DUE");
    expect(await eraseClient(admin, booking.clientId)).toMatchObject({ ok: false, reason: "stillNeeded" });
    expect(await db.client.findUniqueOrThrow({ where: { id: booking.clientId } })).toMatchObject({ anonymizedAt: null, notes: "secret note" });
    await db.payment.update({ where: { id: due.id }, data: { status: "REFUNDED" } });
    expect((await eraseClient(admin, booking.clientId)).ok).toBe(true);
  });

  test("the account goes too", async () => {
    const user = await createUserWithPassword({ email: `secret-${randomUUID()}@example.com`, name: "Secret", password: "a sample password", role: "CLIENT" });
    const booking = await visit({ account: user });
    expect((await eraseClient(admin, booking.clientId)).ok).toBe(true);
    expect(await db.user.count({ where: { id: user.id } })).toBe(0);
    expect(await db.account.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("what goes by itself", () => {
  test("no client, until the salon has decided how long it keeps them", async () => {
    const booking = await visit();
    expect(await forgetOldData()).toEqual({ erased: 0 });
    expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ contactPhone: booking.contactPhone });
  });

  test("then those whose last visit is long ago, but nobody else", async () => {
    const [old, owed] = [await visit(), await visit({ stylistId: stylists[1] })];
    await pay(owed.id, "REFUND_DUE");
    const recent = await visit({ minutes: 14 * 60 });
    await db.booking.update({ where: { id: recent.id }, data: { startsAt: new Date(Date.now() - 86_400_000), endsAt: new Date(Date.now() - 80_000_000) } });
    const samples = await db.user.count();
    await db.siteSettings.update({ where: { id: 1 }, data: { keepClientsMonths: 12 } });
    expect(await forgetOldData()).toEqual({ erased: 1 });
    const names = async (id: string) => (await db.booking.findUniqueOrThrow({ where: { id } })).contactName;
    expect(await names(old.id)).toBe(NO_NAME);
    expect(await names(owed.id)).toBe(owed.contactName);
    expect(await names(recent.id)).toBe(recent.contactName);
    expect(await db.user.count()).toBe(samples);
    expect(await forgetOldData()).toEqual({ erased: 0 });
    await db.booking.delete({ where: { id: recent.id } });
  });

  test("an old account without visits, unless someone is signed in, and accounts that were never confirmed", async () => {
    const make = async (role: "CLIENT" | "ADMIN", emailVerified = true) => {
      const { id } = await createUserWithPassword({ email: `${randomUUID()}@example.com`, name: "Test", password: "a sample password", role });
      await db.user.update({ where: { id }, data: { createdAt: then, emailVerified } });
      return id;
    };
    const [unused, signedIn, staff, unconfirmed] = [await make("CLIENT"), await make("CLIENT"), await make("ADMIN"), await make("CLIENT", false)];
    const session = (userId: string, expiresAt: Date) => db.session.create({ data: { id: randomUUID(), token: randomUUID(), userId, expiresAt } });
    await session(signedIn, new Date(Date.now() + 86_400_000));
    await session(unused, then);
    const left = async () => (await db.user.findMany({ where: { id: { in: [unused, signedIn, staff, unconfirmed] } } })).map((u) => u.id).sort();
    await forgetOldData();
    expect(await left()).toEqual([unused, signedIn, staff].sort());
    expect(await db.session.count({ where: { userId: unused } })).toBe(0);
    await db.siteSettings.update({ where: { id: 1 }, data: { keepClientsMonths: 12 } });
    await forgetOldData();
    expect(await left()).toEqual([signedIn, staff].sort());
    await db.user.deleteMany({ where: { id: { in: [signedIn, staff] } } });
  });

  test("months are counted by the calendar", () => {
    expect(monthsBefore(new Date("2026-03-31T10:00:00Z"), 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(monthsBefore(new Date("2026-01-15T10:00:00Z"), 13).toISOString()).toBe("2024-12-15T10:00:00.000Z");
  });
});

test("a late backup is reported on the live site only", () => {
  const now = new Date("2026-06-10T12:00:00Z");
  const info = (appEnv: string, created: string, last?: string) => ({ appEnv, createdAt: new Date(created), lastBackupAt: last ? new Date(last) : null });
  expect(isBackupLate(info("live", "2026-06-01"), now)).toBe(true);
  expect(isBackupLate(info("live", "2026-06-10"), now)).toBe(false);
  expect(isBackupLate(info("live", "2026-06-01", "2026-06-10"), now)).toBe(false);
  expect(isBackupLate(info("live", "2026-06-01", "2026-06-08"), now)).toBe(true);
  expect(isBackupLate(info("demo", "2026-01-01"), now)).toBe(false);
});
