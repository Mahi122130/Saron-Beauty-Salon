import { describe, expect, test } from "vitest";
import am from "../../messages/am.json";
import en from "../../messages/en.json";
import om from "../../messages/om.json";
import { openingStatus } from "@/lib/opening";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { checkTranslations } from "@/lib/i18n-check";
import { displayPhone, normalizePhone, whatsappUrl } from "@/lib/phone";
import { checkAccess } from "@/server/auth/session";
import { buildAuthEmail } from "@/server/email/auth-emails";

describe("phone numbers", () => {
  test.each([
    ["0911234567", "+251911234567"],
    ["0711 234 567", "+251711234567"],
    ["+251 911-234-567", "+251911234567"],
    [" +251 (911) 234567 ", "+251911234567"],
  ])("accepts %s", (input, expected) => expect(normalizePhone(input)).toBe(expected));
  test.each(["", "911234567", "0811234567", "09112345678", "091123456", "+2510911234567", "+1 911 234 5678", "09112x4567"])(
    "refuses %s",
    (input) => expect(normalizePhone(input)).toBeNull(),
  );
});

test.each([
  [8 * 60 + 30, "2:30"],
  [19 * 60 + 30, "1:30"],
  [6 * 60, "12:00"],
  [12 * 60 + 5, "6:05"],
  [0, "6:00"],
])("%i minutes after midnight is %s on the Ethiopian clock", (minutes, expected) =>
  expect(ethiopianClock(minutes)).toBe(expected));

describe("opening status in Addis Ababa", () => {
  const hours = [
    { weekday: 0, openMin: 600, closeMin: 1020 },
    ...[1, 2, 3, 4, 5].map((weekday) => ({ weekday, openMin: 510, closeMin: 1170 })),
  ];
  // UTC times; Addis Ababa is three hours ahead. 4 January 2026 is a Sunday, and Saturday is closed here.
  test.each([
    ["2026-01-05T05:29:00Z", { state: "opensToday", at: 510 }],
    ["2026-01-05T05:30:00Z", { state: "open", until: 1170 }],
    ["2026-01-05T16:29:00Z", { state: "open", until: 1170 }],
    ["2026-01-05T16:30:00Z", { state: "opensLater", weekday: 2, at: 510 }],
    ["2026-01-04T21:30:00Z", { state: "opensToday", at: 510 }],
    ["2026-01-09T18:00:00Z", { state: "opensLater", weekday: 0, at: 600 }],
  ])("%s", (now, expected) => expect(openingStatus(hours, new Date(now))).toEqual(expected));
  test("no hours at all", () => expect(openingStatus([], new Date())).toEqual({ state: "closed" }));
});

test("phone numbers are shown and linked correctly", () => {
  expect(displayPhone("+251911234567")).toBe("+251 911 234 567");
  expect(whatsappUrl("+251911234567")).toBe("https://wa.me/251911234567");
});

describe("translations", () => {
  test("Amharic and Afaan Oromo are complete", () => {
    expect(checkTranslations(en, am)).toEqual([]);
    expect(checkTranslations(en, om)).toEqual([]);
  });
  test("the check finds missing, empty, unknown and mismatched texts", () => {
    const source = { a: "Hi {name}", b: { c: "x", d: "y" } };
    expect(checkTranslations(source, { a: "Hi {nom}", b: { d: " " }, e: "z" })).toEqual([
      "different placeholders in a",
      "missing b.c",
      "empty b.d",
      "unknown e",
    ]);
  });
});

test("roles open only their own areas", () => {
  expect(checkAccess(null, ["ADMIN"])).toBe("sign-in");
  expect(checkAccess({ role: "CLIENT" }, ["ADMIN"])).toBe("forbidden");
  expect(checkAccess({ role: "STYLIST" }, ["ADMIN"])).toBe("forbidden");
  expect(checkAccess({ role: "ADMIN" }, ["STYLIST"])).toBe("forbidden");
  expect(checkAccess({ role: "ADMIN" }, ["ADMIN"])).toBe("allowed");
});

test("a name cannot put HTML into an email", async () => {
  const email = await buildAuthEmail("verify", "en", `<img src=x onerror="a">`, "https://example.com/?a=1&b=2");
  expect(email.html).not.toContain("<img");
  expect(email.text).toContain("https://example.com/?a=1&b=2");
});
