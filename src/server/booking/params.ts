import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import { fromClock, isCalendarDate } from "@/lib/slots";
import { clientIp, consumeRateLimit } from "../rate-limit";

export const ANY_STYLIST = "any";

export const slug = z.string().regex(/^[a-z0-9-]{1,100}$/);
export const date = z.string().refine(isCalendarDate);
export const time = z.string().transform((text, ctx) => {
  const minutes = fromClock(text);
  if (minutes !== null) return minutes;
  ctx.addIssue({ code: "custom" });
  return z.NEVER;
});

// A choice that makes no sense is treated as not made yet, so an old or mistyped address still opens the page.
export const choices = z.object({
  service: slug.optional().catch(undefined),
  stylist: slug.optional().catch(undefined),
  date: date.optional().catch(undefined),
  time: time.optional().catch(undefined),
  part: z.enum(["morning", "afternoon", "evening"]).optional().catch(undefined),
  notice: z.enum(["taken", "changed", "cancelled", "tooLate", "moved", "payment"]).optional().catch(undefined),
});

/** Generous on purpose: in Ethiopia many phones share one address. */
export async function visitorWithin(action: "slots" | "manage", max = 600) {
  return (await consumeRateLimit(`${action}:ip:${clientIp(await headers())}`, { window: 5 * 60, max })).allowed;
}

/** A page address with the choices that have been made. */
export function withChoices(path: string, made: Record<string, string | undefined>) {
  const query = new URLSearchParams(Object.entries(made).filter((e): e is [string, string] => Boolean(e[1])));
  return query.size ? `${path}?${query}` : path;
}
