"use server";

import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { redirect as redirectOut } from "next/navigation";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { toClock } from "@/lib/slots";
import { getCurrentUser } from "../auth/session";
import { getDb } from "../db";
import { getEnv } from "../env";
import { key, name, optionalEmail, parse, phone, withinLimit, type FormState } from "../forms";
import { logError } from "../log";
import { getDepositOffer, startDeposit } from "../payments/deposits";
import { createBooking } from "./create";
import { manageToken } from "./link";
import { cancelVisit, moveVisit, openManageLink } from "./manage";
import { ANY_STYLIST, date, slug, time, visitorWithin, withChoices } from "./params";
import { VISIT_COOKIE, VISIT_COOKIE_AGE } from "./cookie";

const bookingSchema = z.object({
  requestId: z.uuid(),
  service: slug,
  stylist: slug,
  date,
  time,
  price: z.coerce.number().int().nonnegative(),
  name,
  phone,
  email: z.string().trim().default("").pipe(optionalEmail),
  pay: z.enum(["salon", "deposit"]).default("salon"),
  deposit: z.coerce.number().int().positive().optional(),
  note: z.string().trim().max(500, key("tooLong")).transform((v) => v || undefined),
});

export async function bookAction(_: FormState, form: FormData): Promise<FormState> {
  const { data, values, failure } = parse(bookingSchema, form);
  if (failure) {
    const { name, phone, email, note } = failure.fieldErrors;
    // Anything else is a hidden field, which the page itself fills in.
    return name || phone || email || note ? failure : { error: "unexpected", values: failure.values };
  }
  if (!(await withinLimit("book", data.phone, 60 * 60, 15))) return { error: "tooManyAttempts", values };

  const locale = await getLocale();
  const anyone = data.stylist === ANY_STYLIST;
  let result;
  const user = await getCurrentUser();
  const isStaff = user?.role === "ADMIN";
  const wantsDeposit = data.pay === "deposit" && !isStaff;
  try {
    const [service, stylist] = await Promise.all([
      getDb().service.findUnique({ where: { slug: data.service }, select: { id: true } }),
      anyone ? null : getDb().stylist.findUnique({ where: { slug: data.stylist }, select: { id: true } }),
    ]);
    if (!service || !(anyone || stylist)) return { error: "bookingRefused", values };
    // An offer that has been withdrawn, or a changed amount, is shown again before anything is booked.
    const depositSantim = wantsDeposit && (await getDepositOffer()) ? (data.deposit ?? 0) : 0;
    result = wantsDeposit && !depositSantim ? ({ ok: false, reason: "changed" } as const) : await createBooking({
      requestId: data.requestId,
      serviceId: service.id,
      stylistId: stylist?.id ?? null,
      date: data.date,
      minutes: data.time,
      priceSantim: data.price,
      name: data.name,
      phone: data.phone,
      email: data.email,
      ...(wantsDeposit && { depositSantim }),
      note: data.note,
      locale,
      account: user?.role === "CLIENT" ? user : null, // staff book for other people
      ...(isStaff && { staffId: user.id }),
    });
  } catch (error) {
    logError("booking.create", error);
    return { error: "unexpected", values };
  }
  if (!result.ok) {
    if (result.reason === "limit" || result.reason === "unavailable") return { error: "bookingRefused", values };
    const { service, stylist, date } = data;
    const made = { service, stylist, date, notice: result.reason, ...(result.reason === "changed" && { time: toClock(data.time) }) };
    return redirect({ href: withChoices("/book", made), locale });
  }
  if (isStaff) return redirect({ href: `/admin/bookings/${result.value.id}?notice=booked`, locale });
  (await cookies()).set(VISIT_COOKIE, manageToken(result.value), {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().APP_URL.startsWith("https://"),
    path: "/",
    maxAge: VISIT_COOKIE_AGE,
  });
  const page = `/book/confirmation/${result.value.reference}`;
  if (!wantsDeposit) return redirect({ href: page, locale });
  const checkout = await startDeposit(result.value.id);
  return checkout ? redirectOut(checkout) : redirect({ href: withChoices(page, { notice: "payment" }), locale });
}

const tokenSchema = z.string().max(200);

export async function cancelAction(rawToken: string) {
  const token = tokenSchema.parse(rawToken);
  const locale = await getLocale();
  const page = `/manage/${token}`;
  if (!(await visitorWithin("manage"))) return redirect({ href: page, locale });
  const result = await cancelVisit(token);
  const notice = result.ok ? "cancelled" : result.reason === "tooLate" ? "tooLate" : undefined;
  return redirect({ href: withChoices(page, { notice }), locale });
}

/** Opens the payment page again for a visit that is still held. */
export async function payAction(rawToken: string) {
  const token = tokenSchema.parse(rawToken);
  const locale = await getLocale();
  const page = `/manage/${token}`;
  const visit = (await visitorWithin("manage")) ? await openManageLink(token, locale) : null;
  if (visit?.status !== "HELD") return redirect({ href: page, locale });
  const checkout = await startDeposit(visit.id);
  return checkout ? redirectOut(checkout) : redirect({ href: withChoices(page, { notice: "payment" }), locale });
}

const moveSchema = z.object({ stylist: slug, date, time });

export async function moveAction(rawToken: string, choice: { stylist: string; date: string; time: string }) {
  const token = tokenSchema.parse(rawToken);
  const to = moveSchema.parse(choice);
  const locale = await getLocale();
  const page = `/manage/${token}`;
  if (!(await visitorWithin("manage"))) return redirect({ href: page, locale });
  const anyone = to.stylist === ANY_STYLIST;
  const stylist = anyone ? null : await getDb().stylist.findUnique({ where: { slug: to.stylist }, select: { id: true } });
  const result =
    anyone || stylist
      ? await moveVisit(token, { stylistId: stylist?.id ?? null, date: to.date, minutes: to.time })
      : { ok: false as const, reason: "taken" as const };
  if (!result.ok && result.reason === "taken") {
    return redirect({ href: withChoices(`${page}/reschedule`, { stylist: to.stylist, date: to.date, notice: "taken" }), locale });
  }
  const notice = result.ok ? "moved" : result.reason === "tooLate" ? "tooLate" : undefined;
  return redirect({ href: withChoices(page, { notice }), locale });
}
