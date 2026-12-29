import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { firstFreeTimes } from "@/server/booking/first-free";
import { getOpening } from "@/server/content";
import { getDb } from "@/server/db";
import * as env from "@/server/env";
import { isIndexable } from "@/server/indexing";
import { seedBusinessData } from "@/server/seed";

const db = getDb();
const at = (time: string) => new Date(`2027-01-${time}+03:00`);
beforeAll(async () => {
  await db.timeOff.deleteMany();
  await seedBusinessData();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.timeOff.deleteMany();
});

test("a salon closure changes the opening status, and a stylist's day off does not", async () => {
  const sundayNoon = at("03T12:00:00");
  const day = { startsAt: at("03T00:00:00"), endsAt: at("04T00:00:00") };
  const stylist = await db.stylist.findFirstOrThrow();
  await db.timeOff.create({ data: { ...day, stylistId: stylist.id } });
  expect((await getOpening(sundayNoon)).status).toEqual({ state: "open", until: 1020 });

  await db.timeOff.create({ data: day });
  const closed = await getOpening(sundayNoon);
  expect(closed.status).toEqual({ state: "opensLater", weekday: 1, at: 510 });
  expect(closed.today).toEqual({ weekday: 0, periods: [] });
  // The evening before already knows about it, and the next day is normal again.
  expect((await getOpening(at("02T20:00:00"))).status).toEqual({ state: "opensLater", weekday: 1, at: 510 });
  expect((await getOpening(at("04T08:30:00"))).status).toEqual({ state: "open", until: 1170 });
});

test("the first free time of a stylist skips time off and is the first that can be booked", async () => {
  const mondayMorning = at("04T06:00:00");
  const alem = await db.stylist.findUniqueOrThrow({ where: { slug: "alem" } });
  const nardos = await db.stylist.findUniqueOrThrow({ where: { slug: "nardos" } });
  const { minNoticeMin } = await db.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  expect(minNoticeMin).toBeLessThanOrEqual(150);
  await db.timeOff.create({ data: { stylistId: alem.id, startsAt: at("04T00:00:00"), endsAt: at("05T00:00:00") } });
  const free = await firstFreeTimes(mondayMorning);
  expect(free.get(nardos.id)?.startsAt).toEqual(at("04T08:30:00"));
  expect(free.get(alem.id)?.startsAt).toEqual(at("05T08:30:00"));
});

test("search engines are let in only on the live site with real numbers", async () => {
  const real = env.getEnv();
  const { phone, whatsapp } = await db.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  const set = (data: { phone: string; whatsapp: string }) => db.siteSettings.update({ where: { id: 1 }, data });
  try {
    const appEnv = vi.spyOn(env, "getEnv").mockReturnValue({ ...real, APP_ENV: "live" });
    expect(await isIndexable()).toBe(false);
    await set({ phone: "+251911000001", whatsapp });
    expect(await isIndexable()).toBe(false);
    await set({ phone: "+251911000001", whatsapp: "+251911000002" });
    expect(await isIndexable()).toBe(true);
    appEnv.mockReturnValue({ ...real, APP_ENV: "demo" });
    expect(await isIndexable()).toBe(false);
  } finally {
    await set({ phone, whatsapp });
  }
});
