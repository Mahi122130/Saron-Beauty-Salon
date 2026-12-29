import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { assignLanes } from "@/lib/lanes";
import { addisTime, fitsHours } from "@/lib/slots";
import { asHours, birr, read, readTexts, readWeek, ticked, type Mistakes } from "@/server/admin/fields";
import { phoneDigits } from "@/server/admin/clients";
import { monthAfter } from "@/server/admin/reports";
import { newSlug } from "@/server/admin/services";
import { z } from "zod";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
};

describe("every admin entrance checks the role first", () => {
  const root = "src/server/admin/actions";
  test.each(readdirSync(root).filter((f) => f !== "shared.ts"))("actions in %s", (file) => {
    const source = readFileSync(join(root, file), "utf8");
    expect(source.startsWith('"use server";')).toBe(true);
    const actions = source.split("\nexport ").slice(1);
    expect(actions.length).toBeGreaterThan(0);
    for (const action of actions) expect(action).toMatch(/^async function \w+\([^{]*(?:\{[^}]*\}[^{]*)?\{\n {2}(const admin = )?await requireAdmin\(\);/);
  });
  const pages = readdirSync("src/app/[locale]/(plain)/admin", { recursive: true, encoding: "utf8" }).filter((f) => /(page|layout)\.tsx$/.test(f));
  test.each(pages)("page %s", (file) => {
    const body = readFileSync(join("src/app/[locale]/(plain)/admin", file), "utf8").split("export default async function")[1]!;
    expect(body.split("\n")[1]).toMatch(/await requireAdmin\(\);/);
  });
});

describe("calendar lanes", () => {
  const block = (from: number, to: number) => ({ startsAt: new Date(from), endsAt: new Date(to) });
  test("blocks share a lane unless they overlap", () => {
    expect(assignLanes([block(5, 6), block(0, 2), block(2, 4)])).toMatchObject({ lanes: 1 });
    const { placed, lanes } = assignLanes([block(0, 10), block(1, 3), block(2, 5), block(3, 4)]);
    expect(lanes).toBe(3);
    expect(placed.map((p) => p.lane)).toEqual([0, 1, 2, 1]);
    expect(assignLanes([])).toEqual({ placed: [], lanes: 1 });
  });
});

test("a visit fits only inside the salon's hours and one unbroken shift", () => {
  const visit = (from: number, to: number) => ({ startsAt: addisTime("2032-03-02", from), endsAt: addisTime("2032-03-02", to) }); // a Tuesday
  const hours = [{ weekday: 2, openMin: 540, closeMin: 1080 }];
  const shifts = [{ weekday: 2, startMin: 540, endMin: 720 }, { weekday: 2, startMin: 780, endMin: 1200 }];
  expect(fitsHours(visit(540, 720), hours, shifts)).toBe(true);
  expect(fitsHours(visit(700, 800), hours, shifts)).toBe(false);
  expect(fitsHours(visit(1020, 1100), hours, shifts)).toBe(false);
  expect(fitsHours(visit(540, 600), hours, [{ ...shifts[0]!, weekday: 3 }])).toBe(false);
});

describe("reading forms", () => {
  test.each([["1500", 150000], ["1,500", 150000], [" 1500.5 ", 150050], ["0.05", 5], ["1,250,000", null], ["-5", null], ["1.5.0", null], ["12,00", null], ["", null], ["abc", null], ["1e5", null]])(
    "%j birr is %s santim",
    (typed, santim) => {
      const mistakes: Mistakes = {};
      const result = read(z.object({ price: birr(1) }), form({ price: typed }), mistakes);
      expect(result?.price ?? null).toBe(santim);
      expect(mistakes).toEqual(santim === null ? { price: "amountInvalid" } : {});
    },
  );
  test("a box that is not ticked is not sent, and counts as off", () => {
    const mistakes: Mistakes = {};
    expect(read(z.object({ on: ticked, off: ticked }), form({ on: "on" }), mistakes)).toEqual({ on: true, off: false });
    expect(mistakes).toEqual({});
  });

  test("a week with a break, a day off and mistakes", () => {
    const mistakes: Mistakes = {};
    const week = readWeek(form({ day1_from: "09:00", day1_to: "18:00", day2_from: "09:00", day2_to: "18:00", day2_breakFrom: "12:00", day2_breakTo: "13:00" }), mistakes);
    expect(mistakes).toEqual({});
    expect(week).toEqual([
      { weekday: 1, startMin: 540, endMin: 1080 },
      { weekday: 2, startMin: 540, endMin: 720 },
      { weekday: 2, startMin: 780, endMin: 1080 },
    ]);
    expect(asHours(week.slice(0, 1))).toEqual([{ weekday: 1, openMin: 540, closeMin: 1080 }]);
    readWeek(form({ day0_from: "10:00", day1_from: "18:00", day1_to: "09:00", day2_from: "09:00", day2_to: "18:00", day2_breakFrom: "17:00", day2_breakTo: "19:00", day3_from: "25:00", day3_to: "26:00" }), mistakes);
    expect(mistakes).toMatchObject({ day0_to: "required", day1_to: "timeOrder", day2_breakTo: "timeOrder", day3_from: "dateInvalid" });
  });
  test("every language needs a text, and only a tick marks a translation as reviewed", () => {
    const mistakes: Mistakes = {};
    const texts = readTexts(form({ name_en: "Braids", name_am: " ", name_om: "x".repeat(11), reviewed_om: "on" }), { name: 10 }, mistakes);
    expect(mistakes).toEqual({ name_am: "required", name_om: "tooLong" });
    expect([texts.en.reviewed, texts.am.reviewed, texts.om.reviewed]).toEqual([true, false, true]);
  });
  test("phone search, months and web addresses", async () => {
    expect(["0911 234", "+251 911 234", "911234"].map(phoneDigits)).toEqual(["911234", "911234", "911234"]);
    expect(phoneDigits("Almaz 2")).toBe("");
    expect([monthAfter("2027-12"), monthAfter("2027-01", -1)]).toEqual(["2028-01", "2026-12"]);
    const taken = new Set(["knotless-braids"]);
    expect(await newSlug("Knotless Braids!", async (s) => taken.has(s))).toBe("knotless-braids-2");
    expect(await newSlug("Any", async () => false)).toBe("any-2");
    expect(await newSlug("ሐና", async () => false)).toBe("item");
  });
});
