import { expect, test } from "vitest";
import { changeUntil, depositFor, isRefundable } from "@/lib/deposit";

const startsAt = new Date("2032-03-02T09:00:00Z");
const terms = { changeCutoffMin: 240, refundBeforeCutoff: true, refundAfterCutoff: false, refundNoShow: false };
const cancelled = (hoursBefore: number, saved: unknown = terms) =>
  isRefundable(saved, { by: "CLIENT", startsAt, at: new Date(startsAt.getTime() - hoursBefore * 3_600_000) });

test("the policy: back before the limit, kept from the limit on and for a no-show, always back when the salon cancels", () => {
  expect([cancelled(4.01), cancelled(4), cancelled(1)]).toEqual([true, false, false]);
  expect(isRefundable(terms, { by: "NO_SHOW" })).toBe(false);
  expect(isRefundable(terms, { by: "SALON" })).toBe(true);
});

test("every part follows the saved terms, except that the salon's own cancelling always returns the money", () => {
  const other = { changeCutoffMin: 60, refundBeforeCutoff: false, refundAfterCutoff: true, refundNoShow: true };
  expect([cancelled(2, other), cancelled(0.5, other)]).toEqual([false, true]);
  expect(isRefundable(other, { by: "NO_SHOW" })).toBe(true);
  expect(isRefundable({ ...other, refundBeforeCutoff: false }, { by: "SALON" })).toBe(true);
});

test("terms that cannot be read favour the client", () => expect(cancelled(1, null)).toBe(true));

test("the limit is the one the client accepted, or today's setting when there is no deposit", () => {
  expect(changeUntil(startsAt, terms, 1440)).toEqual(new Date("2032-03-02T05:00:00Z"));
  expect(changeUntil(startsAt, null, 60)).toEqual(new Date("2032-03-02T08:00:00Z"));
});

test("a deposit is a whole number of santim", () => expect([depositFor(150000, 20), depositFor(333, 20)]).toEqual([30000, 67]));
