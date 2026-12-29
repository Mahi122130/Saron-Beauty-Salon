import "server-only";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import type { DayHours } from "@/lib/opening";
import { fromClock } from "@/lib/slots";
import { key, type FormErrorKey, type FormState } from "../forms";
import type { Shift } from "./stylists";
import type { Texts } from "./services";

/** Reads the forms of the dashboards. Every reader checks its fields with Zod and reports to the same list of mistakes. */

export type Mistakes = Record<string, FormErrorKey>;
export const failed = (mistakes: Mistakes): FormState | null => (Object.keys(mistakes).length > 0 ? { fieldErrors: mistakes } : null);

export const id = z.string().regex(/^[\w-]{1,64}$/);
export const requiredText = (max: number) => z.string(key("required")).trim().min(1, key("required")).max(max, key("tooLong"));
export const optionalText = (max: number) => z.string().trim().max(max, key("tooLong")).transform((v) => v || undefined);
export const whole = (min: number, max: number) =>
  z.string(key("numberInvalid")).trim().regex(/^\d{1,9}$/, key("numberInvalid")).transform(Number).pipe(z.number().min(min, key("numberInvalid")).max(max, key("numberInvalid")));
/** Birr as typed, such as "1500" or "1,500.50", in santim. */
export const birr = (min: number) =>
  z.string(key("amountInvalid")).transform((text, ctx) => {
    const match = /^(\d{1,3}(?:,\d{3})+|\d{1,6})(?:\.(\d{1,2}))?$/.exec(text.trim());
    const santim = match ? Number(match[1]!.replace(/,/g, "")) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : NaN;
    if (santim >= min && santim <= 100_000_000) return santim;
    ctx.addIssue({ code: "custom", message: key("amountInvalid") });
    return z.NEVER;
  });
/** An unticked box is not sent at all, so a missing value is a normal answer. */
export const ticked = z.string().optional().transform((v) => v === "on");

export function read<T extends z.ZodType>(schema: T, form: FormData, mistakes: Mistakes) {
  const result = schema.safeParse(Object.fromEntries([...form].filter(([, v]) => typeof v === "string")));
  if (result.success) return result.data;
  for (const issue of result.error.issues) {
    const keys: string[] = ["required", "tooLong", "numberInvalid", "amountInvalid", "emailInvalid", "phoneInvalid", "nameRequired", "dateInvalid"];
    mistakes[String(issue.path[0])] ??= keys.includes(issue.message) ? (issue.message as FormErrorKey) : "invalidChoice";
  }
  return null;
}

/** Fields that exist once per language, such as name_en, name_am and name_om. */
export function readTexts<K extends string>(form: FormData, limits: Record<K, number>, mistakes: Mistakes) {
  const languages = routing.locales.map((locale) => {
    const texts = (Object.keys(limits) as K[]).map((field) => {
      const result = requiredText(limits[field]).safeParse(form.get(`${field}_${locale}`) ?? undefined);
      if (!result.success) mistakes[`${field}_${locale}`] = result.error.issues[0]!.message as FormErrorKey;
      return [field, result.data ?? ""];
    });
    return [locale, { ...Object.fromEntries(texts), reviewed: locale === "en" || form.get(`reviewed_${locale}`) === "on" }];
  });
  return Object.fromEntries(languages) as Texts<Record<K, string>>;
}

const clock = z.string().transform((text, ctx) => {
  if (text === "") return null;
  const minutes = fromClock(text);
  if (minutes !== null) return minutes;
  ctx.addIssue({ code: "custom" });
  return z.NEVER;
});

/** A week of opening or working hours. An empty day is a day off; a break makes two parts of one day. */
export function readWeek(form: FormData, mistakes: Mistakes): Shift[] {
  return [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) => {
    const field = (part: string) => `day${weekday}_${part}`;
    const time = (part: string) => {
      const result = clock.safeParse(form.get(field(part)) ?? "");
      if (!result.success) mistakes[field(part)] = key("dateInvalid");
      return result.data ?? null;
    };
    const [from, to, breakFrom, breakTo] = [time("from"), time("to"), time("breakFrom"), time("breakTo")];
    if (from === null && to === null && breakFrom === null && breakTo === null) return [];
    if (from === null || to === null) mistakes[field(from === null ? "from" : "to")] ??= key("required");
    else if (to <= from) mistakes[field("to")] ??= key("timeOrder");
    else if (breakFrom === null && breakTo === null) return [{ weekday, startMin: from, endMin: to }];
    else if (breakFrom === null || breakTo === null) mistakes[field(breakFrom === null ? "breakFrom" : "breakTo")] ??= key("required");
    else if (breakFrom <= from) mistakes[field("breakFrom")] ??= key("timeOrder");
    else if (breakTo <= breakFrom || breakTo >= to) mistakes[field("breakTo")] ??= key("timeOrder");
    else return [{ weekday, startMin: from, endMin: breakFrom }, { weekday, startMin: breakTo, endMin: to }];
    return [];
  });
}

export const asHours = (shifts: Shift[]): DayHours[] => shifts.map((s) => ({ weekday: s.weekday, openMin: s.startMin, closeMin: s.endMin }));
