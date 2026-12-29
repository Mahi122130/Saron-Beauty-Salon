import { describe, expect, test } from "vitest";
import am from "../../messages/am.json";
import en from "../../messages/en.json";
import om from "../../messages/om.json";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { checkTranslations } from "@/lib/i18n-check";
import { displayPhone, normalizePhone, whatsappUrl } from "@/lib/phone";
import { checkAccess } from "@/server/auth/session";
import { buildAuthEmail } from "@/server/email/auth-emails";
import { clientIp } from "@/server/rate-limit";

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

test("phone numbers are shown and linked correctly", () => {
  expect(displayPhone("+251911234567")).toBe("+251 911 234 567");
  expect(whatsappUrl("+251911234567")).toBe("https://wa.me/251911234567");
  expect(whatsappUrl("+251911234567", "ሰላም & hi")).toBe(`https://wa.me/251911234567?text=${encodeURIComponent("ሰላም & hi")}`);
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

test("the limits count an IPv6 connection, not each of its addresses, and trust one address only", () => {
  const ip = (value?: string) => clientIp(new Headers(value ? { "x-forwarded-for": value } : {}));
  expect(ip("196.188.1.2")).toBe("196.188.1.2");
  expect(ip("::ffff:196.188.1.2")).toBe("::ffff:196.188.1.2");
  expect(ip("2001:db8:0:12::1")).toBe("2001:db8:0:12");
  expect(ip("2001:0DB8:0000:0012:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:0:12");
  expect(ip("2001:db8::1")).toBe("2001:db8:0:0");
  expect(ip("1.1.1.1, 2.2.2.2")).toBe("unknown");
  expect(ip()).toBe("unknown");
});
