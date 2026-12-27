"use server";

import { isAPIError } from "better-auth/api";
import type messages from "../../../messages/en.json";
import { getLocale } from "next-intl/server";
import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";
import { normalizePhone } from "@/lib/phone";
import { saveOwnContactDetails } from "../clients";
import { logError } from "../log";
import { clientIp, consumeRateLimit } from "../rate-limit";
import { getAuth } from "./auth";
import { requireRole } from "./session";

export type FormErrorKey = keyof typeof messages.FormErrors;
export type FormStatusKey = keyof typeof messages.FormStatus;
export type FormState = {
  status?: FormStatusKey;
  error?: FormErrorKey;
  fieldErrors?: Record<string, FormErrorKey>;
  /** What was typed, without passwords, so that the form can be shown again. */
  values?: Record<string, string>;
};

const key = (k: FormErrorKey) => k;
const email = z.string().trim().max(254, key("tooLong")).pipe(z.email(key("emailInvalid")));
const name = z.string().trim().min(1, key("nameRequired")).max(100, key("tooLong"));
const newPassword = z.string().min(PASSWORD_MIN, key("passwordShort")).max(PASSWORD_MAX, key("passwordLong"));

const signInSchema = z.object({ email, password: z.string().min(1, key("passwordRequired")).max(PASSWORD_MAX, key("passwordLong")) });
const registerSchema = z.object({ name, email, password: newPassword });
const forgotSchema = z.object({ email });
const resetSchema = z.object({ token: z.string().min(1).max(200), password: newPassword });
const detailsSchema = z.object({
  name,
  phone: z.string().transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (phone) return phone;
    ctx.addIssue({ code: "custom", message: key("phoneInvalid") });
    return z.NEVER;
  }),
  locale: z.enum(routing.locales, key("invalidChoice")),
});

function parse<T extends z.ZodType>(schema: T, form: FormData) {
  const raw = Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string"));
  const values = Object.fromEntries(Object.entries(raw).filter(([k]) => ["name", "email", "phone", "locale"].includes(k)));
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
async function withinLimit(action: string, subject: string | null, window: number, max: number) {
  const ip = clientIp(await headers());
  const checks = [consumeRateLimit(`${action}:ip:${ip}`, { window, max: max * 4 })];
  if (subject) checks.push(consumeRateLimit(`${action}:to:${subject.toLowerCase()}`, { window, max }));
  return (await Promise.all(checks)).every((c) => c.allowed);
}

export async function signInAction(_: FormState, form: FormData): Promise<FormState> {
  const { data, values, failure } = parse(signInSchema, form);
  if (failure) return failure;
  if (!(await withinLimit("sign-in", data.email, 15 * 60, 10))) return { error: "tooManyAttempts", values };
  const locale = await getLocale();
  try {
    await getAuth().api.signInEmail({
      body: { ...data, callbackURL: `/${locale}/verify-email` },
      headers: await headers(),
    });
  } catch (error) {
    if (!isAPIError(error)) {
      logError("auth.sign-in", error);
      return { error: "unexpected", values };
    }
    return { error: error.body?.code === "EMAIL_NOT_VERIFIED" ? "emailNotVerified" : "credentials", values };
  }
  return redirect({ href: "/account", locale });
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const { data, values, failure } = parse(registerSchema, form);
  if (failure) return failure;
  if (!(await withinLimit("register", data.email, 60 * 60, 5))) return { error: "tooManyAttempts", values };
  const locale = await getLocale();
  try {
    await getAuth().api.signUpEmail({
      body: { ...data, locale, callbackURL: `/${locale}/verify-email` },
      headers: await headers(),
    });
  } catch (error) {
    logError("auth.register", error);
    return { error: "unexpected", values };
  }
  return { status: "registered" };
}

export async function forgotPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const { data, values, failure } = parse(forgotSchema, form);
  if (failure) return failure;
  if (!(await withinLimit("forgot", data.email, 60 * 60, 5))) return { error: "tooManyAttempts", values };
  try {
    await getAuth().api.requestPasswordReset({ body: { email: data.email }, headers: await headers() });
  } catch (error) {
    logError("auth.forgot-password", error);
    return { error: "unexpected", values };
  }
  return { status: "resetRequested" };
}

export async function resetPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const { data, failure } = parse(resetSchema, form);
  if (failure) return failure.fieldErrors?.token ? { error: "linkInvalid" } : failure;
  if (!(await withinLimit("reset", null, 60 * 60, 5))) return { error: "tooManyAttempts" };
  try {
    await getAuth().api.resetPassword({
      body: { token: data.token, newPassword: data.password },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) return { error: "linkInvalid" };
    logError("auth.reset-password", error);
    return { error: "unexpected" };
  }
  return { status: "passwordChanged" };
}

export async function signOutAction() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect({ href: "/sign-in", locale: await getLocale() });
}

export async function saveContactDetailsAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireRole("CLIENT");
  const { data, values, failure } = parse(detailsSchema, form);
  if (failure) return failure;
  if (!(await withinLimit("details", user.id, 60 * 60, 30))) return { error: "tooManyAttempts", values };
  try {
    await saveOwnContactDetails(user, data);
  } catch (error) {
    logError("account.save-details", error);
    return { error: "unexpected", values };
  }
  return { status: "saved", values: { ...values, phone: data.phone } };
}
