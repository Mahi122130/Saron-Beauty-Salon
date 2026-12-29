import { z } from "zod";

/** The refund terms a client accepted, as saved on the booking. */
export const depositTerms = z.object({
  changeCutoffMin: z.number(),
  refundBeforeCutoff: z.boolean(),
  refundAfterCutoff: z.boolean(),
  refundNoShow: z.boolean(),
});
export type DepositTerms = z.output<typeof depositTerms>;

export const depositFor = (priceSantim: number, percent: number) => Math.round((priceSantim * percent) / 100);

/** Until when a visit can be changed online. With a deposit, the terms shown when paying count, not later settings. */
export function changeUntil(startsAt: Date, saved: unknown, currentCutoffMin: number) {
  const terms = depositTerms.safeParse(saved);
  return new Date(startsAt.getTime() - (terms.data?.changeCutoffMin ?? currentCutoffMin) * 60_000);
}

export type VisitEnd = { by: "CLIENT"; at: Date; startsAt: Date } | { by: "SALON" } | { by: "NO_SHOW" };

/** Whether a paid deposit goes back. When the salon cancels it always does. Unreadable terms favour the client. */
export function isRefundable(saved: unknown, end: VisitEnd) {
  if (end.by === "SALON") return true;
  const terms = depositTerms.safeParse(saved).data;
  if (!terms) return true;
  if (end.by === "NO_SHOW") return terms.refundNoShow;
  return end.at < changeUntil(end.startsAt, terms, 0) ? terms.refundBeforeCutoff : terms.refundAfterCutoff;
}
