"use server";

import { isAPIError } from "better-auth/api";
import { getLocale } from "next-intl/server";
import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";
import { saveOwnContactDetails } from "../clients";
import { key, name, parse, phone, withinLimit, type FormState } from "../forms";
import { logError } from "../log";
import { getAuth } from "./auth";
import { requireRole } from "./session";

const email = z.string().trim().max(254, key("tooLong")).pipe(z.email(key("emailInvalid")));
const newPassword = z.string().min(PASSWORD_MIN, key("passwordShort")).max(PASSWORD_MAX, key("passwordLong"));

const signInSchema = z.object({ email, password: z.string().min(1, key("passwordRequired")).max(PASSWORD_MAX, key("passwordLong")) });
const registerSchema = z.object({ name, email, password: newPassword });
const forgotSchema = z.object({ email });
const resetSchema = z.object({ token: z.string().min(1).max(200), password: newPassword });
const detailsSchema = z.object({
  name,
  phone,
  locale: z.enum(routing.locales, key("invalidChoice")),
});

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
