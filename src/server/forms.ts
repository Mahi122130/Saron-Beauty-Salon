import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import type messages from "../../messages/en.json";
import { normalizePhone } from "@/lib/phone";
import { clientIp, consumeRateLimit } from "./rate-limit";

export type FormErrorKey = keyof typeof messages.FormErrors;
export type FormStatusKey = keyof typeof messages.FormStatus;
export type FormState = {
  status?: FormStatusKey;
  error?: FormErrorKey;
  fieldErrors?: Record<string, FormErrorKey>;
  /** What was typed, without passwords, so that the form can be shown again. */
  values?: Record<string, string>;
  /** Booked visits that a change would touch. Sending the digest with the form confirms exactly these. */
  affected?: { digest: string; visits: { id: string; text: string }[] };
};

export const key = (k: FormErrorKey) => k;
export const name = z.string().trim().min(1, key("nameRequired")).max(100, key("tooLong"));
/** An empty field means that no address was given. */
export const optionalEmail = z
  .union([z.literal(""), z.email(key("emailInvalid")).max(200, key("tooLong"))], key("emailInvalid"))
  .transform((v) => v.toLowerCase() || undefined);
export const phone = z.string().transform((value, ctx) => {
  const phone = normalizePhone(value);
  if (phone) return phone;
  ctx.addIssue({ code: "custom", message: key("phoneInvalid") });
  return z.NEVER;
});

export function parse<T extends z.ZodType>(schema: T, form: FormData) {
  const raw = Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string"));
  const values = Object.fromEntries(Object.entries(raw).filter(([k]) => ["name", "email", "phone", "locale", "note", "pay"].includes(k)));
  const result = schema.safeParse(raw);
  if (result.success) return { data: result.data, values };
  const fieldErrors: Record<string, FormErrorKey> = {};
  for (const issue of result.error.issues) {
    // Messages come from the schemas above, which only use translation keys.
    fieldErrors[String(issue.path[0])] ??= issue.message as FormErrorKey;
  }
  return { failure: { fieldErrors, values } satisfies FormState };
}

/** Counts attempts per address and per visitor, because server actions bypass Better Auth's own limits. */
export async function withinLimit(action: string, subject: string | null, window: number, max: number) {
  const ip = clientIp(await headers());
  const checks = [consumeRateLimit(`${action}:ip:${ip}`, { window, max: max * 4 })];
  if (subject) checks.push(consumeRateLimit(`${action}:to:${subject.toLowerCase()}`, { window, max }));
  return (await Promise.all(checks)).every((c) => c.allowed);
}
