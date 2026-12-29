import { randomUUID } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { addisTime } from "@/lib/slots";
import { createBooking, MAX_UPCOMING_PER_PHONE, type NewBooking } from "@/server/booking/create";
import { manageToken, readManageToken } from "@/server/booking/link";
import { cancelVisit, moveVisit, openManageLink } from "@/server/booking/manage";
import { replaceManageLink } from "@/server/booking/salon";
import { bookableStylists, findSlots } from "@/server/booking/slots";
import { getDb } from "@/server/db";
import { sampleAdmin } from "./admin-user";
import { seedBusinessData, seedSampleUsers } from "@/server/seed";

const db = getDb();
const DATE = "2032-03-02"; // a Tuesday that no other test file uses
const now = addisTime("2032-03-01", 12 * 60);
const [NINE, TEN] = [9 * 60, 10 * 60];
let braids: { id: string; priceSantim: number }; // 180 minutes, by Nardos and Makeda
let stylist: Record<string, string>;
let phones = 0;
const newPhone = () => `+2519${String(10_000_000 + phones++)}`;

const clear = async () => {
  await db.message.deleteMany();
  await db.timeOff.deleteMany();
  await db.booking.deleteMany({ where: { startsAt: { gte: now, lt: addisTime("2032-06-01") } } });
};
beforeAll(async () => {
  await seedBusinessData();
  await seedSampleUsers("a sample password");
  braids = await db.service.findUniqueOrThrow({ where: { slug: "braids" } });
  stylist = Object.fromEntries((await db.stylist.findMany()).map((s) => [s.slug, s.id]));
});
beforeEach(clear);
afterEach(clear);

const request = (extra: Partial<NewBooking> = {}): NewBooking => ({
  requestId: randomUUID(), serviceId: braids.id, stylistId: stylist.nardos!, date: DATE, minutes: NINE, priceSantim: braids.priceSantim,
  name: "Almaz", phone: newPhone(), locale: "en", now, ...extra,
});
const book = async (extra: Partial<NewBooking> = {}) => {
  const result = await createBooking(request(extra));
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return db.booking.findUniqueOrThrow({ where: { id: result.value.id } });
};
const outcome = async (extra: Partial<NewBooking> = {}) => {
  const result = await createBooking(request(extra));
  return result.ok ? "booked" : result.reason;
};
const reasons = (results: { ok: boolean; reason?: string }[]) => results.filter((r) => !r.ok).map((r) => r.reason);

describe("booking", () => {
  test("saves the details, names, price and length on the booking", async () => {
    const booking = await book({ note: "Thin braids", locale: "am" });
    expect(booking).toMatchObject({
      status: "CONFIRMED", stylistId: stylist.nardos, anyStylist: false, contactName: "Almaz", clientNote: "Thin braids", locale: "am",
      priceSantim: braids.priceSantim, durationMin: 180, depositSantim: 0, depositTerms: null, holdExpiresAt: null,
      startsAt: addisTime(DATE, NINE), endsAt: addisTime(DATE, NINE + 180),
    });
    expect(booking.reference).toMatch(/^[2-9A-HJKMNP-Z]{7}$/);
    expect(booking.serviceNames).toMatchObject({ en: "Braids", am: "ሹሩባ", om: "Shurrubbaa" });
  });

  test("20 people want the same time with one stylist: exactly one gets it", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => createBooking(request())));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(new Set(reasons(results))).toEqual(new Set(["taken"]));
  });

  test("20 people want the same time with any stylist: every qualified stylist is booked once", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => createBooking(request({ stylistId: null }))));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(new Set(reasons(results))).toEqual(new Set(["taken"]));
    const booked = await db.booking.findMany({ where: { startsAt: addisTime(DATE, NINE) } });
    expect(booked.map((b) => b.stylistId).sort()).toEqual([stylist.nardos, stylist.makeda].sort());
  });

  test("any stylist means the one with the fewest visits that day", async () => {
    await book({ stylistId: stylist.nardos, minutes: 15 * 60 });
    expect((await book({ stylistId: null })).stylistId).toBe(stylist.makeda);
  });

  test("a time taken outside this code is refused by the database and reported as taken", async () => {
    const other = await book({ minutes: 14 * 60 });
    const write = db.booking.update({ where: { id: other.id }, data: { startsAt: addisTime(DATE, NINE), endsAt: addisTime(DATE, NINE + 180) } });
    // Whichever is first, both cannot succeed.
    const [direct, normal] = await Promise.allSettled([write, createBooking(request())]);
    const booked = normal.status === "fulfilled" && normal.value.ok;
    expect([direct.status === "fulfilled", booked].filter(Boolean)).toHaveLength(1);
    if (!booked) expect(normal).toMatchObject({ value: { reason: "taken" } });
  });

  test("the same form sent five times gives one booking", async () => {
    const same = request({ stylistId: null });
    const results = await Promise.all(Array.from({ length: 5 }, () => createBooking(same)));
    expect(results.map((r) => r.ok && r.value.id)).toEqual(Array(5).fill(same.requestId));
    expect(await db.booking.count({ where: { contactPhone: same.phone } })).toBe(1);
    // Someone else who sends that ID learns nothing about the booking.
    expect(await outcome({ requestId: same.requestId, minutes: 14 * 60 })).toBe("unavailable");
  });

  test("times the page would not offer are refused", async () => {
    expect(await outcome({ minutes: NINE + 7 })).toBe("taken"); // between two steps
    expect(await outcome({ minutes: 17 * 60 })).toBe("taken"); // would end after closing
    expect(await outcome({ date: "2032-02-29" })).toBe("taken"); // past
    expect(await outcome({ date: "2032-05-01" })).toBe("taken"); // 61 days ahead
    expect(await outcome({ now: addisTime(DATE, NINE - 119) })).toBe("taken"); // less than 2 hours' notice
    expect(await outcome({ now: addisTime(DATE, NINE - 120) })).toBe("booked");
  });

  test("a stylist who does not offer the service, a changed price and an inactive stylist are refused", async () => {
    expect(await outcome({ stylistId: stylist.alem })).toBe("unavailable");
    expect(await outcome({ priceSantim: braids.priceSantim - 1 })).toBe("changed");
    await db.stylist.update({ where: { id: stylist.nardos }, data: { isActive: false } });
    try {
      expect(await outcome()).toBe("unavailable");
    } finally {
      await db.stylist.update({ where: { id: stylist.nardos }, data: { isActive: true } });
    }
  });

  test("closures block everyone and time off blocks one stylist", async () => {
    await db.timeOff.create({ data: { stylistId: stylist.nardos, startsAt: addisTime(DATE), endsAt: addisTime(DATE, 24 * 60) } });
    expect(await outcome()).toBe("taken");
    expect((await book({ stylistId: null })).stylistId).toBe(stylist.makeda);
    await db.timeOff.create({ data: { startsAt: addisTime(DATE, 14 * 60), endsAt: addisTime(DATE, 24 * 60) } });
    expect(await outcome({ stylistId: stylist.makeda, minutes: 14 * 60 })).toBe("taken");
  });

  test("one number has a limited number of coming visits, also when they arrive together", async () => {
    const phone = newPhone();
    const results = await Promise.all(
      Array.from({ length: MAX_UPCOMING_PER_PHONE + 3 }, (_, i) => createBooking(request({ phone, date: `2032-03-1${i}`, minutes: TEN }))),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(MAX_UPCOMING_PER_PHONE);
    expect(reasons(results)).toEqual(["limit", "limit", "limit"]);
  });
});

describe("holds", () => {
  test("a hold saves the deposit and terms, blocks the time for ten minutes, then frees it", async () => {
    expect(await outcome({ depositSantim: 30000 })).toBe("changed"); // deposits are switched off
    await db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: true } });
    expect(await outcome({ depositSantim: 29999 })).toBe("changed");
    const held = await book({ depositSantim: 30000 }).finally(() => db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: false } }));
    expect(held).toMatchObject({
      status: "HELD", depositSantim: 30000, holdExpiresAt: new Date(now.getTime() + 600_000),
      depositTerms: { changeCutoffMin: 240, refundBeforeCutoff: true, refundAfterCutoff: false, refundNoShow: false },
    });
    const later = (ms: number) => new Date(now.getTime() + ms);
    expect(await outcome({ now: later(599_999) })).toBe("taken");
    const slots = async (time: Date) => findSlots(db, { stylistIds: [stylist.nardos!], durationMin: 180, now: time, date: DATE });
    expect((await slots(later(599_999))).some((s) => s.minutes === NINE)).toBe(false);
    expect((await slots(later(600_000))).some((s) => s.minutes === NINE)).toBe(true);
    expect(await outcome({ now: later(600_000) })).toBe("booked");
    expect((await db.booking.findUniqueOrThrow({ where: { id: held.id } })).status).toBe("EXPIRED");
  });
});

describe("clients", () => {
  test("a guest joins an earlier guest only with the same phone and name", async () => {
    const phone = newPhone();
    const first = await book({ phone });
    expect((await book({ phone, date: "2032-03-03" })).clientId).toBe(first.clientId);
    expect((await book({ phone, date: "2032-03-04", name: "Sara" })).clientId).not.toBe(first.clientId);
  });

  test("a guest is never joined to an account, and an account keeps its own details", async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: "client@example.com" } });
    const phone = newPhone();
    const own = await db.client.upsert({
      where: { userId: user.id }, create: { userId: user.id, name: "Almaz", phone }, update: { name: "Almaz", phone },
    });
    expect((await book({ phone })).clientId).not.toBe(own.id);
    const signedIn = await book({ date: "2032-03-03", name: "Another name", account: user });
    expect(signedIn).toMatchObject({ clientId: own.id, contactName: "Another name", contactEmail: user.email });
    expect(await db.client.findUniqueOrThrow({ where: { id: own.id } })).toEqual(own);
  });
});

describe("private links", () => {
  test("only the exact link opens a booking, and nothing secret is stored", async () => {
    const booking = await book();
    const token = manageToken(booking);
    expect(await openManageLink(token, "om", now)).toMatchObject({
      reference: booking.reference, status: "CONFIRMED", serviceName: "Shurrubbaa", stylistName: "Nardos", canCancel: true, canMove: true,
    });
    const [id, version, signature] = token.split(".") as [string, string, string];
    const forged = signature.slice(0, -2) + (signature.endsWith("AA") ? "BB" : "AA");
    for (const bad of [`${id}.2.${signature}`, `${id}.1.${forged}`, `${randomUUID()}.1.${signature}`, `${id}.${version}`, "", booking.reference]) {
      expect(readManageToken(bad)).toBeNull();
      expect(await openManageLink(bad, "en", now)).toBeNull();
      expect(await cancelVisit(bad, now)).toMatchObject({ reason: "invalid" });
      expect(await moveVisit(bad, { stylistId: null, date: DATE, minutes: 14 * 60 }, now)).toMatchObject({ reason: "invalid" });
    }
    expect(JSON.stringify(await db.booking.findUniqueOrThrow({ where: { id } }))).not.toContain(signature);
  });

  test("replacing a link stops the old one at once", async () => {
    const booking = await book();
    const old = manageToken(booking);
    const fresh = manageToken(await replaceManageLink(await sampleAdmin(), booking.id));
    expect(await openManageLink(old, "en", now)).toBeNull();
    expect(await cancelVisit(old, now)).toMatchObject({ reason: "invalid" });
    expect(await openManageLink(fresh, "en", now)).not.toBeNull();
  });
});

describe("cancelling and moving", () => {
  const queue = (bookingId: string, key: string) =>
    db.message.create({ data: { bookingId, channel: "EMAIL", template: "x", locale: "en", recipient: "a@example.com", payload: {}, dedupeKey: key } });
  const statusOf = async (id: string) => (await db.message.findUniqueOrThrow({ where: { id } })).status;

  test("cancelling frees the time and stops reminders, but not other messages", async () => {
    const booking = await book();
    const reminder = await queue(booking.id, `reminder:${booking.id}:x:EMAIL`);
    const other = await queue(booking.id, `confirmed:${booking.id}`);
    expect(await cancelVisit(manageToken(booking), now)).toEqual({ ok: true, value: undefined });
    expect(await cancelVisit(manageToken(booking), now)).toEqual({ ok: true, value: undefined });
    expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ status: "CANCELLED", cancelledBy: "CLIENT", cancelledAt: now });
    expect([await statusOf(reminder.id), await statusOf(other.id)]).toEqual(["CANCELLED", "QUEUED"]);
    expect(await outcome()).toBe("booked");
  });

  test("changes stop four hours before the visit", async () => {
    const booking = await book();
    const token = manageToken(booking);
    const cutoff = addisTime(DATE, NINE - 240);
    expect(await openManageLink(token, "en", cutoff)).toMatchObject({ canCancel: false, canMove: false, isUpcoming: true });
    expect(await cancelVisit(token, cutoff)).toMatchObject({ reason: "tooLate" });
    expect(await moveVisit(token, { stylistId: null, date: DATE, minutes: 14 * 60 }, cutoff)).toMatchObject({ reason: "tooLate" });
    expect(await cancelVisit(token, new Date(cutoff.getTime() - 1))).toMatchObject({ ok: true });
  });

  test("moving keeps price, length, reference and link, and stops old reminders", async () => {
    const booking = await book();
    const reminder = await queue(booking.id, `reminder:${booking.id}:x:EMAIL`);
    await db.service.update({ where: { id: braids.id }, data: { priceSantim: 999_00, durationMin: 60 } });
    try {
      // Overlapping its own old time is fine.
      expect(await moveVisit(manageToken(booking), { stylistId: stylist.nardos!, date: DATE, minutes: TEN }, now)).toMatchObject({ ok: true });
    } finally {
      await db.service.update({ where: { id: braids.id }, data: { priceSantim: braids.priceSantim, durationMin: 180 } });
    }
    const moved = await db.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(moved).toMatchObject({
      reference: booking.reference, manageTokenVersion: 1, priceSantim: braids.priceSantim,
      startsAt: addisTime(DATE, TEN), endsAt: addisTime(DATE, TEN + 180),
    });
    expect(await statusOf(reminder.id)).toBe("CANCELLED");
  });

  test("when the new time is taken the visit stays where it was", async () => {
    const booking = await book();
    await book({ minutes: 14 * 60 });
    expect(await moveVisit(manageToken(booking), { stylistId: stylist.nardos!, date: DATE, minutes: 14 * 60 }, now)).toMatchObject({ reason: "taken" });
    expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toEqual(booking);
  });

  test("two visits swapping stylists at the same moment do not block each other, 10 rounds in a row", async () => {
    const a = await book({ stylistId: stylist.nardos });
    const b = await book({ stylistId: stylist.makeda, minutes: 14 * 60 });
    for (let round = 0; round < 10; round++) {
      const [toA, toB] = round % 2 ? [stylist.nardos!, stylist.makeda!] : [stylist.makeda!, stylist.nardos!];
      const moves = [
        moveVisit(manageToken(a), { stylistId: toA, date: DATE, minutes: NINE }, now),
        moveVisit(manageToken(b), { stylistId: toB, date: DATE, minutes: 14 * 60 }, now),
      ];
      expect((await Promise.all(moves)).every((r) => r.ok)).toBe(true);
    }
  });

  test("a cancelled visit cannot be moved", async () => {
    const booking = await book();
    await cancelVisit(manageToken(booking), now);
    expect(await moveVisit(manageToken(booking), { stylistId: null, date: DATE, minutes: TEN }, now)).toMatchObject({ reason: "invalid" });
  });
});

test("the calendar covers today to the last day and never a past time", async () => {
  const slots = await findSlots(db, { stylistIds: await bookableStylists(db, braids.id), durationMin: 180, now });
  expect(slots[0]).toMatchObject({ date: "2032-03-01", minutes: 14 * 60 });
  expect(slots.at(-1)!.date).toBe("2032-04-30");
});
