import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { SalonPaymentMethod } from "@/generated/prisma/enums";
import { addisTime } from "@/lib/slots";
import { assertAdmin, type Admin } from "@/server/admin/access";
import { addTimeOff, getTimeOff, removeTimeOff, saveBusinessHours } from "@/server/admin/availability";
import { findBookings } from "@/server/admin/bookings";
import { findClients, getClient, mergeClients, saveClient } from "@/server/admin/clients";
import { addGalleryPhoto, listGallery, removeGalleryPhoto } from "@/server/admin/gallery";
import { askRefund, recordRefund, recordSalonPayment, refundStep, removeSalonPayment } from "@/server/admin/payments";
import { getReport } from "@/server/admin/reports";
import { getService, saveService, type ServiceDetails } from "@/server/admin/services";
import { getSettings, saveSettings } from "@/server/admin/settings";
import { createStylistAccount, getStylist, removeStylistAccount, saveStylist, type StylistDetails } from "@/server/admin/stylists";
import { visitsDigest } from "@/server/booking/affected";
import { createBooking, MAX_UPCOMING_PER_PHONE, type NewBooking } from "@/server/booking/create";
import { cancelVisit } from "@/server/booking/manage";
import { manageToken } from "@/server/booking/link";
import { cancelBySalon, moveBySalon, recordOutcome } from "@/server/booking/salon";
import { getOwnVisits } from "@/server/clients";
import { getActiveServices, getGallery } from "@/server/content";
import { getDb } from "@/server/db";
import { setEmailAdapter, type Email } from "@/server/email/adapter";
import { storePhoto } from "@/server/media/photos";
import { DiskStorage } from "@/server/media/storage";
import { ProviderRefusal, setPaymentProvider, type PaymentProvider } from "@/server/payments/provider";
import { getOwnSchedule, getSalonSchedule } from "@/server/schedule";
import { seedBusinessData, seedSampleUsers } from "@/server/seed";
import { sampleAdmin } from "./admin-user";

const db = getDb();
const DATE = "2032-08-03"; // a Tuesday that no other test file uses
const now = addisTime("2032-08-02", 12 * 60);
const [NINE, TWO] = [9 * 60, 14 * 60];
let admin: Admin;
let braids: { id: string; priceSantim: number };
let stylist: Record<string, string>;
let phones = 0;
const newPhone = () => `+2519${String(20_000_000 + phones++)}`;

const mine = { startsAt: { gte: addisTime("2032-08-01"), lt: addisTime("2032-10-01") } };
const clear = async () => {
  await db.message.deleteMany();
  await db.auditLog.deleteMany();
  await db.timeOff.deleteMany();
  await db.payment.deleteMany({ where: { booking: mine } });
  await db.booking.deleteMany({ where: mine });
};
beforeAll(async () => {
  await seedBusinessData();
  await seedSampleUsers("a sample password");
  admin = await sampleAdmin();
  braids = await db.service.findUniqueOrThrow({ where: { slug: "braids" } });
  stylist = Object.fromEntries((await db.stylist.findMany()).map((s) => [s.slug, s.id]));
});
beforeEach(clear);
afterAll(clear);

async function book(extra: Partial<NewBooking> = {}) {
  const result = await createBooking({
    requestId: randomUUID(), serviceId: braids.id, stylistId: stylist.nardos!, date: DATE, minutes: NINE, priceSantim: braids.priceSantim,
    name: "Almaz", phone: newPhone(), email: "almaz@example.com", locale: "en", now, ...extra,
  });
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return db.booking.findUniqueOrThrow({ where: { id: result.value.id } });
}
const booking = (id: string) => db.booking.findUniqueOrThrow({ where: { id } });
const terms = (refundNoShow = false) => ({ changeCutoffMin: 240, refundBeforeCutoff: true, refundAfterCutoff: false, refundNoShow });
const pay = (bookingId: string, extra: object = {}) =>
  db.payment.create({ data: { bookingId, purpose: "DEPOSIT", provider: "CHAPA", txRef: randomUUID(), amountSantim: 30000, status: "PAID", paidAt: now, ...extra } });
const payment = (id: string) => db.payment.findUniqueOrThrow({ where: { id } });
const actions = async () => (await db.auditLog.findMany({ orderBy: { createdAt: "asc" } })).map((a) => a.action);
const templates = async (id: string) => (await db.message.findMany({ where: { bookingId: id }, orderBy: { template: "asc" } })).map((m) => `${m.template}:${m.status}`);

test("only an admin passes the check", async () => {
  const [client, alem] = await Promise.all(["client@example.com", "alem@example.com"].map((email) => db.user.findUniqueOrThrow({ where: { email } })));
  for (const user of [null, client!, alem!]) expect(() => assertAdmin(user)).toThrow("Not an admin");
  expect(assertAdmin(admin)).toBe(admin);
});

describe("visits", () => {
  test("when the salon cancels, everything paid goes back, however late it is", async () => {
    const visit = await book();
    await db.booking.update({ where: { id: visit.id }, data: { depositSantim: 30000, depositTerms: terms() } });
    const [deposit, balance] = [await pay(visit.id), await pay(visit.id, { purpose: "BALANCE", provider: "SALON", salonMethod: "CASH" })];
    const late = addisTime(DATE, NINE - 5);
    expect(await cancelBySalon(admin, visit.id, late)).toMatchObject({ ok: true });
    expect(await cancelBySalon(admin, visit.id, late)).toMatchObject({ ok: true });
    expect(await booking(visit.id)).toMatchObject({ status: "CANCELLED", cancelledBy: "SALON" });
    for (const p of [deposit, balance]) expect(await payment(p.id)).toMatchObject({ status: "REFUND_DUE", refundReason: "SALON_CANCELLED" });
    expect(await templates(visit.id)).toEqual(["booked:QUEUED", "cancelled:QUEUED"]);
    expect(await actions()).toEqual(["booking.cancel"]);
  });

  test("a client who cancels late loses the deposit, but not what was paid beyond it", async () => {
    const visit = await book();
    await db.booking.update({ where: { id: visit.id }, data: { depositSantim: 30000, depositTerms: { ...terms(), refundBeforeCutoff: false } } });
    const [deposit, balance] = [await pay(visit.id), await pay(visit.id, { purpose: "BALANCE", provider: "SALON", salonMethod: "CASH" })];
    expect(await cancelVisit(manageToken(visit), now)).toMatchObject({ ok: true });
    expect((await payment(deposit.id)).status).toBe("PAID");
    expect((await payment(balance.id)).status).toBe("REFUND_DUE");
  });

  test("the salon books without the limits for visitors, and moves a visit that clients can no longer move", async () => {
    const phone = newPhone();
    const soon = addisTime(DATE, NINE - 10);
    for (let i = 0; i < MAX_UPCOMING_PER_PHONE; i++) {
      await book({ phone, stylistId: i % 2 ? stylist.nardos! : stylist.makeda!, date: `2032-08-${10 + Math.floor(i / 2)}` });
    }
    const visit = await book({ phone, now: soon, staffId: admin.id });
    expect(visit.startsAt).toEqual(addisTime(DATE, NINE));
    await book({ minutes: TWO });
    expect(await moveBySalon(admin, visit.id, { stylistId: stylist.nardos!, date: DATE, minutes: TWO }, soon)).toMatchObject({ reason: "taken" });
    expect(await moveBySalon(admin, visit.id, { stylistId: null, date: DATE, minutes: TWO }, soon)).toMatchObject({ ok: true });
    expect(await booking(visit.id)).toMatchObject({ stylistId: stylist.makeda, startsAt: addisTime(DATE, TWO) });
    expect(await templates(visit.id)).toContain("moved:QUEUED");
    expect(await actions()).toEqual(["booking.create", "booking.move"]);
  });

  test("an outcome can be marked once the visit has begun, and taken back while its time is free", async () => {
    const visit = await book();
    expect(await recordOutcome(admin, visit.id, "COMPLETED", now)).toMatchObject({ reason: "invalid" });
    const later = addisTime(DATE, NINE + 30);
    expect(await recordOutcome(admin, visit.id, "COMPLETED", later)).toMatchObject({ ok: true });
    expect(await recordOutcome(admin, visit.id, "NO_SHOW", later)).toMatchObject({ reason: "invalid" });
    expect(await cancelBySalon(admin, visit.id, later)).toMatchObject({ reason: "invalid" });
    expect(await recordOutcome(admin, visit.id, "CONFIRMED", later)).toMatchObject({ ok: true });
    expect(await recordOutcome(admin, visit.id, "NO_SHOW", later)).toMatchObject({ ok: true });
    await db.booking.create({ data: { ...(await booking(visit.id)), id: randomUUID(), reference: "ZZZZZZZ", status: "CONFIRMED", serviceNames: {}, depositTerms: undefined } });
    expect(await recordOutcome(admin, visit.id, "CONFIRMED", later)).toMatchObject({ reason: "taken" });
    expect((await booking(visit.id)).status).toBe("NO_SHOW");
  });

  test("a missed visit follows the accepted terms, and taking it back restores the deposit", async () => {
    const later = addisTime(DATE, NINE + 30);
    const visit = await book();
    await db.booking.update({ where: { id: visit.id }, data: { depositSantim: 30000, depositTerms: terms(true) } });
    const { id } = await pay(visit.id);
    await recordOutcome(admin, visit.id, "NO_SHOW", later);
    expect(await payment(id)).toMatchObject({ status: "REFUND_DUE", refundReason: "NO_SHOW" });
    await recordOutcome(admin, visit.id, "CONFIRMED", later);
    expect(await payment(id)).toMatchObject({ status: "PAID", refundReason: null });
    await db.booking.update({ where: { id: visit.id }, data: { depositTerms: terms(false) } });
    await recordOutcome(admin, visit.id, "NO_SHOW", later);
    expect((await payment(id)).status).toBe("PAID");
  });

  test("are found by reference, name and any usual form of the phone number", async () => {
    const visit = await book({ name: "Tigist Bekele", phone: "+251977000111" });
    await book({ minutes: TWO });
    for (const q of [visit.reference.toLowerCase(), "tigist", "0977 000", "+251 977 000 111"]) {
      expect((await findBookings(admin, { q, page: 1 })).rows.map((r) => r.id), q).toEqual([visit.id]);
    }
    expect((await findBookings(admin, { from: DATE, to: DATE, stylist: "nardos", status: "CONFIRMED", page: 1 })).rows).toHaveLength(2);
    expect((await findBookings(admin, { from: "2032-08-04", to: "2032-08-04", page: 1 })).rows).toHaveLength(0);
  });
});

describe("hours, time off and stylists", () => {
  const reasonOf = async (work: Promise<{ ok: boolean; reason?: string; visits?: readonly { id: string }[] }>) => {
    const r = await work;
    return r.ok ? "ok" : [r.reason, ...(r.visits ?? []).map((v) => v.id)];
  };

  test("time off first shows the visits in it, and a confirmation covers only those", async () => {
    const visit = await book();
    const off = { stylistId: stylist.nardos!, startsAt: addisTime(DATE), endsAt: addisTime(DATE, 1440), reason: "Family" };
    const asked = await addTimeOff(admin, off, undefined, now);
    expect(asked).toMatchObject({ reason: "affected", visits: [{ id: visit.id }] });
    const digest = visitsDigest(asked.ok ? [] : asked.visits);
    const second = await book({ minutes: TWO });
    expect(await reasonOf(addTimeOff(admin, off, digest, now))).toEqual(["affected", visit.id, second.id]);
    expect(await db.timeOff.count()).toBe(0);
    await cancelBySalon(admin, second.id, now);
    expect(await reasonOf(addTimeOff(admin, off, digest, now))).toBe("ok");
    expect((await booking(visit.id)).status).toBe("CONFIRMED");
    const [saved] = await getTimeOff(admin, now);
    expect(saved).toMatchObject({ reason: "Family", visits: [{ id: visit.id }] });
    await expect(book({ minutes: TWO })).rejects.toThrow("taken");
    expect(await removeTimeOff(admin, saved!.id)).toBe(true);
    expect(await removeTimeOff(admin, saved!.id)).toBe(false);
    await book({ minutes: TWO });
  });

  test("a closure and bookings at the same moment never miss each other", async () => {
    const off = { stylistId: null, startsAt: addisTime(DATE), endsAt: addisTime(DATE, 1440) };
    const [closed, ...visits] = await Promise.all([
      addTimeOff(admin, off, undefined, now),
      ...[stylist.nardos!, stylist.makeda!].map((stylistId) => book({ stylistId }).then((b) => b.id, () => null)),
    ]);
    const booked = visits.filter(Boolean);
    // Either the closure came first and nobody could book, or the visits that came first were shown.
    expect(closed.ok ? booked.length : closed.visits.length > 0).toBe(closed.ok ? 0 : true);
  });

  test("shorter opening hours show the visits that no longer fit", async () => {
    const before = await db.businessHours.findMany();
    const visit = await book();
    await book({ minutes: TWO });
    const hours = before.map((h) => (h.weekday === 2 ? { ...h, openMin: NINE + 60 } : h));
    const asked = await saveBusinessHours(admin, hours, undefined, now);
    expect(asked).toMatchObject({ reason: "affected", visits: [{ id: visit.id }] });
    expect(await db.businessHours.findMany()).toEqual(before);
    expect(await saveBusinessHours(admin, hours, visitsDigest(asked.ok ? [] : asked.visits), now)).toMatchObject({ ok: true });
    expect(await saveBusinessHours(admin, hours, undefined, now), "already outside before this change").toMatchObject({ ok: true });
    expect(await saveBusinessHours(admin, before, undefined, now)).toMatchObject({ ok: true });
  });

  const detailsOf = async (id: string): Promise<StylistDetails> => {
    const s = (await getStylist(admin, id))!;
    const text = (locale: string) => ({ name: "", bio: "", ...s.translations.find((t) => t.locale === locale), reviewed: locale === "en" });
    const plain = (locale: string) => (({ name, bio, reviewed }) => ({ name, bio, reviewed }))(text(locale));
    return {
      isActive: s.isActive, sortOrder: s.sortOrder, serviceIds: s.services.map((x) => x.serviceId), photo: null, removePhoto: false,
      shifts: s.hours.map(({ weekday, startMin, endMin }) => ({ weekday, startMin, endMin })), texts: { en: plain("en"), am: plain("am"), om: plain("om") },
    };
  };

  test("a stylist's change shows the visits it touches: leaving, other hours, a service less", async () => {
    const visit = await book();
    const details = await detailsOf(stylist.nardos!);
    const cases: Partial<StylistDetails>[] = [
      { isActive: false },
      { shifts: details.shifts.filter((s) => s.weekday !== 2) },
      { serviceIds: details.serviceIds.filter((id) => id !== braids.id) },
    ];
    for (const change of cases) expect(await reasonOf(saveStylist(admin, stylist.nardos!, { ...details, ...change }, undefined, now))).toEqual(["affected", visit.id]);
    expect(await reasonOf(saveStylist(admin, stylist.nardos!, { ...details, shifts: details.shifts.filter((s) => s.weekday !== 3) }, undefined, now))).toBe("ok");
    expect(await reasonOf(saveStylist(admin, stylist.nardos!, details, undefined, now))).toBe("ok");
    expect(await actions()).toEqual(["stylist.save", "stylist.save"]);
    expect((await getStylist(admin, stylist.nardos!))!.translations.find((t) => t.locale === "am")!.needsReview).toBe(true);
  });

  test("a stylist gets a sign-in by email and loses it at once", async () => {
    const inbox: Email[] = [];
    setEmailAdapter({ send: async (mail) => void inbox.push(mail) });
    try {
      expect(await createStylistAccount(admin, stylist.nardos!, "client@example.com")).toBe("emailUnusable");
      expect(await createStylistAccount(admin, stylist.alem!, "other@example.com"), "has one already").toBe("invalid");
      expect(await createStylistAccount(admin, stylist.nardos!, "Nardos@example.com")).toBe("created");
      expect(await db.user.findUniqueOrThrow({ where: { email: "nardos@example.com" }, include: { stylist: true } })).toMatchObject({ role: "STYLIST", stylist: { id: stylist.nardos } });
      await expect.poll(() => inbox.map((m) => m.to)).toEqual(["nardos@example.com"]);
      expect(inbox[0]!.text).toContain("/reset-password?token=");
      expect(await removeStylistAccount(admin, stylist.nardos!)).toBe(true);
      expect(await db.user.findUnique({ where: { email: "nardos@example.com" } })).toBeNull();
      expect(await removeStylistAccount(admin, stylist.nardos!)).toBe(false);
    } finally {
      setEmailAdapter(undefined);
    }
  });

  test("a stylist sees only their own visits, without phone numbers or emails", async () => {
    const hair = await db.service.findUniqueOrThrow({ where: { slug: "hair-colouring" } });
    const own = await book({ serviceId: hair.id, priceSantim: hair.priceSantim, stylistId: stylist.alem!, phone: "+251977123123" });
    await book();
    await addTimeOff(admin, { stylistId: stylist.nardos!, startsAt: addisTime(DATE, TWO), endsAt: addisTime(DATE, TWO + 60), reason: "Nardos's own" }, undefined, now);
    const alem = await db.user.findUniqueOrThrow({ where: { email: "alem@example.com" } });
    const schedule = await getOwnSchedule(alem, { from: DATE, to: DATE }, "en");
    expect(schedule).toMatchObject({ visits: [{ id: own.id, serviceName: "Hair colouring" }], timeOff: [] });
    expect(JSON.stringify(schedule)).not.toMatch(/977123123|almaz@/);
    await expect(getOwnSchedule(admin, { from: DATE, to: DATE }, "en")).rejects.toThrow("Not a stylist");
    expect((await getSalonSchedule(admin, { from: DATE, to: DATE }, "en")).visits).toHaveLength(2);
  });
});

describe("clients", () => {
  const person = (extra: object = {}) => db.client.create({ data: { name: "Sara", phone: newPhone(), ...extra } });

  test("merging moves the visits, keeps their contact details and is written down", async () => {
    const [first, second] = [await book({ name: "Sara T" }), await book({ name: "Sara Tesfaye", minutes: TWO })];
    const earlier = await person();
    expect(await mergeClients(admin, second.clientId, earlier.id)).toMatchObject({ ok: true });
    await db.client.update({ where: { id: second.clientId }, data: { notes: "Likes tea" } });
    expect(await mergeClients(admin, first.clientId, second.clientId)).toMatchObject({ ok: true });
    expect(await booking(second.id)).toMatchObject({ clientId: first.clientId, contactName: "Sara Tesfaye", contactPhone: second.contactPhone });
    const kept = (await getClient(admin, first.clientId))!;
    expect(kept.bookings).toHaveLength(2);
    expect(kept.notes).toBe("Likes tea");
    expect(kept.mergedFrom.map((m) => m.id).sort(), "records merged earlier come along").toEqual([earlier.id, second.clientId].sort());
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "client.merge", entityId: first.clientId } });
    expect(log).toMatchObject({ actorId: admin.id, changes: { mergedId: second.clientId, bookingIds: [second.id] } });
    expect((await findClients(admin, { q: "Sara Tesfaye" })).rows).toHaveLength(0);
    for (const [a, b] of [[first.clientId, second.clientId], [second.clientId, first.clientId], [first.clientId, first.clientId], [first.clientId, "nobody"]]) {
      expect(await mergeClients(admin, a!, b!)).toMatchObject({ reason: "invalid" });
    }
    expect(await saveClient(admin, second.clientId, { name: "x", phone: newPhone(), email: null, locale: "en", notes: null })).toMatchObject({ reason: "invalid" });
  });

  test("a record with an account is never merged away, and its owner then sees the earlier visits", async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: "client@example.com" } });
    const account = await db.client.upsert({ where: { userId: user.id }, create: { userId: user.id, name: "Sample", phone: newPhone() }, update: {} });
    const guest = await book({ name: "Sample" });
    expect(await getOwnVisits(user, now)).toEqual({ coming: [], past: [] });
    expect(await mergeClients(admin, guest.clientId, account.id)).toMatchObject({ reason: "hasAccount" });
    expect(await mergeClients(admin, account.id, guest.clientId)).toMatchObject({ ok: true });
    expect((await getOwnVisits(user, now)).coming).toMatchObject([{ id: guest.id, token: manageToken(guest) }]);
  });

  test("a visit booked while two records are merged never stays behind on the old one", async () => {
    const phone = newPhone();
    const old = await book({ phone, name: "Hiwot" });
    const kept = await person({ name: "Hiwot G" });
    const [merge, ...made] = await Promise.all([
      mergeClients(admin, kept.id, old.clientId),
      ...[4, 5, 6].map((d) => book({ phone, name: "Hiwot", date: `2032-08-0${d}` })),
    ]);
    expect(merge.ok).toBe(true);
    for (const { id } of made) expect((await booking(id)).clientId).not.toBe(old.clientId);
  });

  test("two merges in opposite directions at once leave one record", async () => {
    const [a, b] = [await person(), await person()];
    const results = await Promise.all([mergeClients(admin, a.id, b.id), mergeClients(admin, b.id, a.id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  test("changed details stay out of the log and out of earlier visits", async () => {
    const visit = await book({ name: "Old Name" });
    const phone = newPhone();
    expect(await saveClient(admin, visit.clientId, { name: "New Name", phone, email: "new@example.com", locale: "am", notes: null })).toMatchObject({ ok: true });
    expect((await booking(visit.id)).contactName).toBe("Old Name");
    const log = JSON.stringify(await db.auditLog.findMany());
    expect(log).toContain('"locale":["en","am"]');
    for (const secret of ["New Name", phone, "new@example.com", "Old Name"]) expect(log).not.toContain(secret);
  });
});

describe("payments", () => {
  const cash = (bookingId: string, extra: { requestId?: string; amountSantim?: number; method?: SalonPaymentMethod } = {}) =>
    recordSalonPayment(admin, { requestId: randomUUID(), bookingId, amountSantim: 120000, method: "CASH", ...extra }, addisTime(DATE, NINE));

  test("a payment at the salon is recorded once, and a mistake can be taken back", async () => {
    const visit = await book();
    const requestId = randomUUID();
    await Promise.all([cash(visit.id, { requestId }), cash(visit.id, { requestId }), cash(visit.id, { requestId })]);
    const rows = await db.payment.findMany({ where: { bookingId: visit.id } });
    expect(rows).toMatchObject([{ purpose: "BALANCE", provider: "SALON", salonMethod: "CASH", status: "PAID", recordedById: admin.id, isTest: false }]);
    expect(await removeSalonPayment(admin, rows[0]!.id)).toMatchObject({ ok: true, value: visit.id });
    expect(await removeSalonPayment(admin, rows[0]!.id)).toMatchObject({ reason: "invalid" });
    expect((await payment(rows[0]!.id)).status).toBe("CANCELLED");
    const online = await pay(visit.id);
    expect(await removeSalonPayment(admin, online.id), "money from the payment company is not a mistake").toMatchObject({ reason: "invalid" });
    await cancelBySalon(admin, visit.id, now);
    expect(await cash(visit.id)).toMatchObject({ reason: "invalid" });
  });

  test("money can be recorded as returned by hand, but not while the payment company is returning it", async () => {
    const visit = await book();
    const due = { status: "REFUND_DUE" as const };
    const byHand = await pay(visit.id, due);
    expect(refundStep(await payment(byHand.id))).toBe("byHand"); // no payment company is connected here
    await Promise.all([recordRefund(admin, byHand.id, now), recordRefund(admin, byHand.id, now)]);
    expect(await payment(byHand.id)).toMatchObject({ status: "REFUNDED", refundedAt: now });
    expect((await templates(visit.id)).filter((t) => t.startsWith("refunded"))).toHaveLength(1);
    expect((await actions()).filter((a) => a === "payment.refundByHand")).toHaveLength(1);
    const running = await pay(visit.id, { ...due, refundAskedAt: now, refundRef: "R1" });
    expect(await recordRefund(admin, running.id, now)).toMatchObject({ reason: "invalid" });
    expect(await recordRefund(admin, (await pay(visit.id)).id, now)).toMatchObject({ reason: "invalid" });
  });

  test("after a lost answer the payment company is asked again only on purpose", async () => {
    let answer: Error | null = new Error("no answer");
    let asked = 0;
    const refund = async () => {
      asked++;
      if (answer) throw answer;
      return { refundRef: "R" };
    };
    setPaymentProvider({ name: "CHAPA", isTest: false, refund } as unknown as PaymentProvider);
    try {
      const { id } = await pay((await book()).id, { status: "REFUND_DUE" });
      expect(refundStep(await payment(id))).toBe("ask");
      expect(await askRefund(admin, id)).toBe("unconfirmed");
      expect(refundStep(await payment(id))).toBe("unconfirmed");
      expect(await askRefund(admin, id)).toBe("alreadyAsked");
      answer = new ProviderRefusal("no");
      expect(await askRefund(admin, id, true)).toBe("refused");
      expect(await payment(id)).toMatchObject({ refundAskedAt: null, refundError: "REFUSED" });
      answer = null;
      expect((await Promise.all([askRefund(admin, id), askRefund(admin, id), askRefund(admin, id, true)])).filter((r) => r === "asked")).toHaveLength(1);
      expect(asked).toBe(3);
      expect(refundStep(await payment(id))).toBe("waiting");
      // The server stopped before it could write down any answer.
      await db.payment.update({ where: { id }, data: { refundRef: null, refundAskedAt: new Date(Date.now() - 11 * 60_000) } });
      expect(refundStep(await payment(id))).toBe("unconfirmed");
    } finally {
      setPaymentProvider(undefined);
    }
  });

  test("reports count money that was kept, by the day it came in, and never a test payment", async () => {
    const visit = await book();
    await cash(visit.id);
    await cash(visit.id, { amountSantim: 5000, method: "MOBILE_MONEY" });
    const [lastOfMonth, nextMonth] = [new Date(addisTime("2032-09-01").getTime() - 1), addisTime("2032-09-01")];
    await pay(visit.id, { paidAt: lastOfMonth });
    const other = await book({ minutes: TWO });
    await pay(other.id, { paidAt: nextMonth });
    await pay(other.id, { status: "REFUNDED", refundedAt: now, amountSantim: 700 });
    await pay(other.id, { status: "REFUND_DUE" });
    await pay(visit.id, { purpose: "BALANCE", isTest: true, amountSantim: 999999 });
    const report = await getReport(admin, "2032-08", "am");
    expect(report).toMatchObject({ totalSantim: 155000, depositSantim: 30000, refundedSantim: 700, testsLeftOut: 1, visits: { CONFIRMED: 2 } });
    expect(report.byMethod).toEqual([{ name: "CASH", santim: 120000, count: 1 }, { name: "MOBILE_MONEY", santim: 5000, count: 1 }]);
    expect(report.byService).toEqual([{ name: "ሹሩባ", santim: 155000, count: 3 }]);
    expect(report.days).toHaveLength(31);
    expect(report.days.filter((d) => d.santim)).toEqual([{ date: DATE, santim: 125000 }, { date: "2032-08-31", santim: 30000 }]);
    expect((await getReport(admin, "2032-09", "en")).totalSantim).toBe(30000);
  });
});

describe("photos, services and settings", () => {
  const files = async () => (await readdir(process.env.UPLOAD_DIR!)).sort();
  const picture = (width = 3000, height = 2000) => sharp({ create: { width, height, channels: 3, background: "#a45" } });
  const file = (data: Buffer | string) => new File([typeof data === "string" ? data : new Uint8Array(data)], "photo.jpg");
  const photoFile = async () => file(await picture().withExif({ IFD3: { GPSLatitude: "9/1 4/1 0/1", GPSLatitudeRef: "N" } }).jpeg().toBuffer());
  const text = (name: string) => ({ name, description: name, reviewed: false });
  const details = (extra: Partial<ServiceDetails> = {}): ServiceDetails => ({
    priceSantim: 80000, durationMin: 30, isActive: true, sortOrder: 90, texts: { en: text("Fringe trim"), am: text("ቁረጥ"), om: text("Muruu") }, photo: null, removePhoto: false, ...extra,
  });

  test("a photo is made anew: smaller, and without the place where it was taken", async () => {
    const original = await photoFile();
    expect((await sharp(await original.arrayBuffer()).metadata()).exif).toBeDefined();
    const stored = (await storePhoto(original))!;
    expect(stored).toMatchObject({ width: 2000, height: 1333 });
    const saved = await new DiskStorage(process.env.UPLOAD_DIR!).read(stored.path);
    const meta = await sharp(saved!).metadata();
    expect(meta).toMatchObject({ format: "webp" });
    expect(meta.exif).toBeUndefined();
  });

  test("anything that is not a photo is refused, and so is a name with a path", async () => {
    const before = await files();
    for (const bad of ["", "<script>alert(1)</script>", '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>', "GIF89a"]) expect(await storePhoto(file(bad))).toBeNull();
    expect(await files()).toEqual(before);
    const storage = new DiskStorage(process.env.UPLOAD_DIR!);
    for (const name of ["../../.env", "x.webp", "..%2F.env", `${randomUUID()}.png`]) await expect(storage.read(name)).rejects.toThrow("Not a stored file");
    expect(await storage.read(`${randomUUID()}.webp`)).toBeNull();
  });

  test("a new service with a photo, a replaced photo, and a refused change leave no stray files", async () => {
    const before = await files();
    const first = await storePhoto(await photoFile());
    const made = await saveService(admin, null, details({ photo: first }));
    if (!made.ok) throw new Error(made.reason);
    const { id } = made.value;
    expect(await getActiveServices("am")).toContainEqual(expect.objectContaining({ slug: "fringe-trim", name: "ቁረጥ", image: first!.path }));
    const second = await storePhoto(await photoFile());
    expect(await saveService(admin, id, details({ photo: second, priceSantim: 90000 }))).toMatchObject({ ok: true });
    expect(await files()).toEqual([...before, second!.path].sort());
    expect(await saveService(admin, "unknown", details({ photo: await storePhoto(await photoFile()) }))).toMatchObject({ reason: "invalid" });
    expect(await files()).toEqual([...before, second!.path].sort());
    expect(await saveService(admin, id, details({ removePhoto: true, isActive: false }))).toMatchObject({ ok: true });
    expect((await getService(admin, id))!.image).toBeNull();
    expect(await files()).toEqual(before);
    expect(await db.mediaAsset.count()).toBe(0);
    const log = await db.auditLog.findMany({ where: { entityId: id }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["service.create", "service.save", "service.save"]);
    expect(log[1]!.changes).toEqual({ priceSantim: [80000, 90000], photo: true });
    await db.service.delete({ where: { id } });
  });

  test("gallery photos appear when visible, and deleting one deletes the picture", async () => {
    const before = await files();
    const alt = (text: string, reviewed = false) => ({ alt: text, reviewed });
    const values = { sortOrder: 1, texts: { en: alt("Long braids"), am: alt("ረጅም ሹሩባ"), om: alt("Shurrubbaa dheeraa", true) } };
    await addGalleryPhoto(admin, (await storePhoto(await photoFile()))!, { ...values, isVisible: true });
    await addGalleryPhoto(admin, (await storePhoto(await photoFile()))!, { ...values, isVisible: false });
    expect((await getGallery("om")).own.map((p) => p.alt)).toEqual(["Shurrubbaa dheeraa"]);
    for (const { id } of await listGallery(admin)) expect(await removeGalleryPhoto(admin, id)).toBe(true);
    expect(await files()).toEqual(before);
    expect((await getGallery("om")).own).toEqual([]);
  });

  test("settings record what changed, and nothing when nothing did", async () => {
    const { id, updatedAt, galleryShowsStock, texts: rows, ...values } = await getSettings(admin);
    const textOf = (locale: string) => (({ address, aboutText, needsReview }) => ({ address, aboutText, reviewed: !needsReview }))(rows.find((r) => r.locale === locale)!);
    const texts = { en: textOf("en"), am: textOf("am"), om: textOf("om") };
    await saveSettings(admin, values, texts);
    expect(await actions()).toEqual([]);
    await saveSettings(admin, { ...values, slotStepMin: 30, latitude: 9.05 }, texts);
    expect((await db.auditLog.findFirstOrThrow()).changes).toEqual({ slotStepMin: [15, 30], latitude: [null, 9.05] });
    await saveSettings(admin, values, texts);
  });
});
