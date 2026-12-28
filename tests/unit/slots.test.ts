import { describe, expect, test } from "vitest";
import { businessHours } from "../../prisma/seed-data";
import { addDays, addisDate, addisTime, dayPart, freeStarts, fromClock, isCalendarDate, toClock } from "@/lib/slots";

// 4 January 2027 is a Monday (8:30 to 19:30) and 3 January a Sunday (10:00 to 17:00).
const at = (time: string) => new Date(`2027-01-${time}:00+03:00`);
const busy = (from: string, to: string) => ({ startsAt: at(from), endsAt: at(to) });
const allWeek = businessHours.map((h) => ({ weekday: h.weekday, startMin: h.openMin, endMin: h.closeMin }));
const starts = (options: Partial<Parameters<typeof freeStarts>[0]> = {}) =>
  freeStarts({
    date: "2027-01-04", hours: businessHours, shifts: allWeek, busy: [], durationMin: 60, stepMin: 60, earliest: new Date(0), ...options,
  }).map(toClock);

describe("free start times", () => {
  test("the whole visit fits between opening and closing", () => {
    const all = starts({ stepMin: 15, durationMin: 180 });
    expect([all[0], all.at(-1), all.length]).toEqual(["08:30", "16:30", 33]);
    expect(starts({ date: "2027-01-03", durationMin: 180 })).toEqual(["10:00", "11:00", "12:00", "13:00", "14:00"]);
  });
  test("a visit longer than the day has no start", () => expect(starts({ durationMin: 661 })).toEqual([]));
  test("a day without salon hours or without a shift has no start", () => {
    expect(starts({ hours: businessHours.filter((h) => h.weekday !== 1) })).toEqual([]);
    expect(starts({ shifts: allWeek.filter((s) => s.weekday !== 1) })).toEqual([]);
  });
  test("a shift outside the salon's hours adds nothing", () =>
    expect(starts({ shifts: [{ weekday: 1, startMin: 0, endMin: 10 * 60 + 30 }] })).toEqual(["08:30", "09:30"]));
  test("a split shift gives times in both halves, none across the gap", () =>
    expect(
      starts({ shifts: [{ weekday: 1, startMin: 510, endMin: 630 }, { weekday: 1, startMin: 14 * 60, endMin: 16 * 60 + 30 }] }),
    ).toEqual(["08:30", "09:30", "14:30", "15:30"]));
  test("another visit blocks every overlap, but not back to back", () => {
    const free = starts({ stepMin: 30, busy: [busy("04T10:00", "04T11:00")] });
    expect(free.slice(0, 4)).toEqual(["08:30", "09:00", "11:00", "11:30"]);
  });
  test("time off that starts the day before and ends the day after blocks the day", () =>
    expect(starts({ busy: [busy("03T12:00", "05T12:00")] })).toEqual([]));
  test("a visit on the next day changes nothing", () => expect(starts({ busy: [busy("05T09:00", "05T10:00")] })).toEqual(starts()));
  test("the notice rule rounds up to the next start", () => {
    expect(starts({ earliest: at("04T16:30") })).toEqual(["16:30", "17:30", "18:30"]);
    expect(starts({ earliest: at("04T16:31") })).toEqual(["17:30", "18:30"]);
    expect(starts({ earliest: at("05T00:00") })).toEqual([]);
  });
});

test("days follow Addis Ababa, not UTC", () => {
  expect(addisDate(new Date("2027-01-04T20:59:59Z"))).toBe("2027-01-04");
  expect(addisDate(new Date("2027-01-04T21:00:00Z"))).toBe("2027-01-05");
  expect(addisTime("2027-01-04", 510).toISOString()).toBe("2027-01-04T05:30:00.000Z");
  expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
});

test("dates and times from web addresses are checked", () => {
  expect(["2027-01-05", "2028-02-29"].every(isCalendarDate)).toBe(true);
  expect(["2027-02-29", "2027-02-31", "2027-13-01", "2027-1-5", "", "2027-01-05T00:00"].some(isCalendarDate)).toBe(false);
  expect([fromClock("08:30"), fromClock("23:59"), fromClock("24:00"), fromClock("8:30"), fromClock("08:60")]).toEqual([510, 1439, null, null, null]);
});

test("the day is split at noon and at 5 PM", () =>
  expect([719, 720, 1019, 1020].map(dayPart)).toEqual(["morning", "afternoon", "afternoon", "evening"]));
