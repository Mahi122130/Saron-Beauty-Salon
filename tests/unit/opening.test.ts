import { createTranslator } from "next-intl";
import { describe, expect, test } from "vitest";
import am from "../../messages/am.json";
import en from "../../messages/en.json";
import om from "../../messages/om.json";
import { businessHours } from "../../prisma/seed-data";
import { nextChange, openingStatus, openPeriods, weekInShort, type Closure } from "@/lib/opening";
import { openingText } from "@/lib/opening-text";

/** A time in Addis Ababa. 2 January 2027 is a Saturday, 3 January a Sunday and 4 January a Monday. */
const at = (time: string) => new Date(`2027-01-${time}+03:00`);
const closure = (from: string, to: string): Closure => ({ startsAt: at(from), endsAt: at(to) });
const [WEEKDAY, SUNDAY] = [{ open: 510, close: 1170 }, { open: 600, close: 1020 }];
const status = (time: string, closures: Closure[] = []) => openingStatus(businessHours, closures, at(time));

describe("the moment at which an open page changes", () => {
  test.each([
    ["at midnight, the opening", "04T00:00:00", [], "04T08:30:00"],
    ["a second before opening, the opening", "04T08:29:59", [], "04T08:30:00"],
    ["at opening, the closing", "04T08:30:00", [], "04T19:30:00"],
    ["a second before closing, the closing", "04T19:29:59", [], "04T19:30:00"],
    ["at closing, the next day", "04T19:30:00", [], "05T00:00:00"],
    ["on Sunday, the earlier closing", "03T12:00:00", [], "03T17:00:00"],
    ["before a break, the start of the break", "04T10:00:00", [closure("04T12:00:00", "04T13:00:00")], "04T12:00:00"],
    ["in a break, the end of the break", "04T12:30:00", [closure("04T12:00:00", "04T13:00:00")], "04T13:00:00"],
    ["on a day off, the next day", "04T10:00:00", [closure("04T00:00:00", "05T00:00:00")], "05T00:00:00"],
  ])("%s", (_, now, closures, expected) => expect(nextChange(businessHours, closures, at(now))).toEqual(at(expected)));
});

describe("opening status, just before and after each change", () => {
  test.each([
    ["Monday, a second before opening", "04T08:29:59", { state: "opensToday", at: WEEKDAY.open }],
    ["Monday, at opening", "04T08:30:00", { state: "open", until: WEEKDAY.close }],
    ["Monday, a second before closing", "04T19:29:59", { state: "open", until: WEEKDAY.close }],
    ["Monday, at closing", "04T19:30:00", { state: "opensLater", weekday: 2, at: WEEKDAY.open }],
    ["Monday, just after midnight", "04T00:00:00", { state: "opensToday", at: WEEKDAY.open }],
    ["Saturday, at closing", "02T19:30:00", { state: "opensLater", weekday: 0, at: SUNDAY.open }],
    ["Sunday, at the weekday opening time", "03T08:30:00", { state: "opensToday", at: SUNDAY.open }],
    ["Sunday, a second before opening", "03T09:59:59", { state: "opensToday", at: SUNDAY.open }],
    ["Sunday, at opening", "03T10:00:00", { state: "open", until: SUNDAY.close }],
    ["Sunday, a second before closing", "03T16:59:59", { state: "open", until: SUNDAY.close }],
    ["Sunday, at closing", "03T17:00:00", { state: "opensLater", weekday: 1, at: WEEKDAY.open }],
  ])("%s", (_, time, expected) => expect(status(time)).toEqual(expected));

  test("a day off each week is skipped", () => {
    const closedOnSunday = businessHours.filter((h) => h.weekday !== 0);
    expect(openingStatus(closedOnSunday, [], at("02T19:30:00"))).toEqual({ state: "opensLater", weekday: 1, at: WEEKDAY.open });
  });
  test("without any hours the salon is closed", () => expect(openingStatus([], [], at("04T12:00:00"))).toEqual({ state: "closed" }));
});

describe("opening status during closures", () => {
  const sunday = closure("03T00:00:00", "04T00:00:00");
  const afternoon = closure("04T14:00:00", "05T00:00:00");
  const morning = closure("04T00:00:00", "04T12:00:00");
  const lunch = closure("04T12:00:00", "04T13:00:00");
  test.each([
    ["closed all Sunday", "03T12:00:00", [sunday], { state: "opensLater", weekday: 1, at: WEEKDAY.open }],
    ["the evening before a closed Sunday", "02T20:00:00", [sunday], { state: "opensLater", weekday: 1, at: WEEKDAY.open }],
    ["the morning of an early closing", "04T09:00:00", [afternoon], { state: "open", until: 14 * 60 }],
    ["a second before an early closing", "04T13:59:59", [afternoon], { state: "open", until: 14 * 60 }],
    ["at an early closing", "04T14:00:00", [afternoon], { state: "opensLater", weekday: 2, at: WEEKDAY.open }],
    ["the morning of a late opening", "04T09:00:00", [morning], { state: "opensToday", at: 12 * 60 }],
    ["at a late opening", "04T12:00:00", [morning], { state: "open", until: WEEKDAY.close }],
    ["during a break", "04T12:30:00", [lunch], { state: "opensToday", at: 13 * 60 }],
    ["two closures that touch", "04T09:00:00", [morning, lunch], { state: "opensToday", at: 13 * 60 }],
    ["a closure that is over", "04T12:00:00", [sunday], { state: "open", until: WEEKDAY.close }],
    ["six days ahead", "04T12:00:00", [closure("04T00:00:00", "10T00:00:00")], { state: "opensLater", weekday: 0, at: SUNDAY.open }],
    ["a week ahead gives the date", "04T12:00:00", [closure("04T00:00:00", "11T00:00:00")], { state: "opensOn", date: at("11T00:00:00"), at: WEEKDAY.open }],
    ["closed for the foreseeable future", "04T12:00:00", [{ startsAt: at("01T00:00:00"), endsAt: new Date("2028-01-01") }], { state: "closed" }],
  ])("%s", (_, time, closures, expected) => expect(status(time, closures)).toEqual(expected));

  test("today's hours lose the closed part", () => {
    expect(openPeriods(businessHours, [lunch], at("04T09:00:00")).periods).toEqual([
      { from: WEEKDAY.open, to: 720 },
      { from: 780, to: WEEKDAY.close },
    ]);
    expect(openPeriods(businessHours, [sunday], at("03T09:00:00")).periods).toEqual([]);
  });
});

describe("opening status in words", () => {
  const say = (locale: "en" | "am" | "om", time: string, closures: Closure[] = []) => {
    const t = createTranslator({ locale, messages: { en, am, om }[locale], namespace: "Salon" });
    return openingText(status(time, closures), locale, (key, values) => t(key, values)).replace(/\s/g, " ");
  };
  test("English", () => {
    expect(say("en", "03T16:59:59")).toBe("Open now, until 5:00 PM");
    expect(say("en", "03T17:00:00")).toBe("Opens Monday at 8:30 AM");
    expect(say("en", "03T09:59:59")).toBe("Opens today at 10:00 AM");
    expect(say("en", "04T12:00:00", [closure("04T00:00:00", "11T00:00:00")])).toBe("Opens Monday, January 11 at 8:30 AM");
  });
  test("Amharic and Afaan Oromo add the Ethiopian time and date", () => {
    expect(say("am", "03T17:00:00")).toBe("ሰኞ 8:30 ጥዋት (በኢትዮጵያ ሰዓት 2:30) ይከፈታል");
    expect(say("om", "03T10:00:00")).toBe("Amma banaa dha, hanga 5:00 PM (sa'aatii Itoophiyaa 11:00)");
    const week = [closure("04T00:00:00", "11T00:00:00")];
    expect(say("am", "04T12:00:00", week)).toContain("(በኢትዮጵያ አቆጣጠር ጥር 3)");
    expect(say("om", "04T12:00:00", week)).toContain("(akka lakkoofsa Itoophiyaatti Amajji 3)");
  });
});

describe("the week in short", () => {
  test("joins neighbouring days with the same hours", () => {
    expect(weekInShort(businessHours)).toEqual([
      { first: 1, last: 6, open: { from: WEEKDAY!.open, to: WEEKDAY!.close } },
      { first: 0, last: 0, open: { from: SUNDAY!.open, to: SUNDAY!.close } },
    ]);
  });

  test("a closed day stands alone, and splits the days around it", () => {
    const days = weekInShort(businessHours.filter((h) => h.weekday !== 3)).map(({ first, last, open }) => [first, last, open !== null]);
    expect(days).toEqual([[1, 2, true], [3, 3, false], [4, 6, true], [0, 0, true]]);
  });
});
