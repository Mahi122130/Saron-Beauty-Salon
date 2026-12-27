import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { getActiveStylists, getOpening } from "@/server/content";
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

test("a stylist counts as a sample until the profile text is changed", async () => {
  const where = { stylist: { slug: "hanna" }, locale: "en" as const };
  const { bio } = await db.stylistTranslation.findFirstOrThrow({ where });
  await db.stylistTranslation.updateMany({ where, data: { bio: "Hanna's real profile." } });
  expect((await getActiveStylists("en")).map((s) => s.isSample)).toEqual([false, true, true]);
  await db.stylistTranslation.updateMany({ where, data: { bio } });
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
