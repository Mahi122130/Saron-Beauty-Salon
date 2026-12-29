"use server";

import { z } from "zod";
import { SalonPaymentMethod } from "@/generated/prisma/enums";
import { ANY_STYLIST, date, slug, time, withChoices } from "../../booking/params";
import { cancelBySalon, moveBySalon, recordOutcome, replaceManageLink } from "../../booking/salon";
import { getDb } from "../../db";
import { withinLimit, type FormState } from "../../forms";
import { requireAdmin } from "../access";
import { birr, failed, id, read, type Mistakes } from "../fields";
import { askRefund, recordRefund, recordSalonPayment, removeSalonPayment } from "../payments";
import { goTo, guarded, type Notice } from "./shared";

const pageOf = (bookingId: string) => `/admin/bookings/${bookingId}`;

export async function cancelVisitAction(rawId: string) {
  const admin = await requireAdmin();
  const bookingId = id.parse(rawId);
  const result = await cancelBySalon(admin, bookingId);
  return goTo(pageOf(bookingId), result.ok ? "cancelled" : "notPossible");
}

const outcomeSchema = z.enum(["COMPLETED", "NO_SHOW", "CONFIRMED"]);

export async function outcomeAction(rawId: string, rawOutcome: z.input<typeof outcomeSchema>) {
  const admin = await requireAdmin();
  const bookingId = id.parse(rawId);
  const result = await recordOutcome(admin, bookingId, outcomeSchema.parse(rawOutcome));
  return goTo(pageOf(bookingId), result.ok ? "outcome" : result.reason === "taken" ? "taken" : "notPossible");
}

const moveSchema = z.object({ stylist: slug, date, time });

export async function moveVisitAction(rawId: string, choice: { stylist: string; date: string; time: string }) {
  const admin = await requireAdmin();
  const bookingId = id.parse(rawId);
  const to = moveSchema.parse(choice);
  const anyone = to.stylist === ANY_STYLIST;
  const stylist = anyone ? null : await getDb().stylist.findUnique({ where: { slug: to.stylist }, select: { id: true } });
  if (!anyone && !stylist) return goTo(pageOf(bookingId), "notPossible");
  const result = await moveBySalon(admin, bookingId, { stylistId: stylist?.id ?? null, date: to.date, minutes: to.time });
  if (!result.ok && result.reason === "taken") return goTo(withChoices(`${pageOf(bookingId)}/move`, { stylist: to.stylist, date: to.date }), "taken");
  return goTo(pageOf(bookingId), result.ok ? "moved" : "notPossible");
}

export async function newLinkAction(rawId: string) {
  const admin = await requireAdmin();
  const bookingId = id.parse(rawId);
  await replaceManageLink(admin, bookingId);
  return goTo(pageOf(bookingId), "newLink");
}

const paymentSchema = z.object({ requestId: z.uuid(), amount: birr(1), method: z.enum(SalonPaymentMethod) });

export async function recordPaymentAction(rawId: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const bookingId = id.parse(rawId);
  const mistakes: Mistakes = {};
  const data = read(paymentSchema, form, mistakes);
  if (!data) return failed(mistakes)!;
  let done = false;
  const state = await guarded("payment.record", async () => {
    const result = await recordSalonPayment(admin, { bookingId, requestId: data.requestId, amountSantim: data.amount, method: data.method });
    done = result.ok;
    return result.ok ? {} : { error: "notPossible" };
  });
  return done ? goTo(`${pageOf(bookingId)}#payments`, "paymentRecorded") : state;
}

export async function removePaymentAction(rawId: string, rawBookingId: string) {
  const admin = await requireAdmin();
  const result = await removeSalonPayment(admin, id.parse(rawId));
  return goTo(`${pageOf(id.parse(rawBookingId))}#payments`, result.ok ? "paymentRemoved" : "notPossible");
}

const placeSchema = z.enum(["booking", "payments"]);
/** Refunds can be handled on the page of the visit and in the list of payments. */
async function backFrom(place: string, paymentId: string, notice: Notice) {
  if (placeSchema.parse(place) === "payments") return goTo("/admin/payments", notice);
  const { bookingId } = await getDb().payment.findUniqueOrThrow({ where: { id: paymentId }, select: { bookingId: true } });
  return goTo(`${pageOf(bookingId)}#payments`, notice);
}

export async function refundAction(rawId: string, again: boolean, place: string) {
  const admin = await requireAdmin();
  const paymentId = id.parse(rawId);
  if (!(await withinLimit("refund", admin.id, 60, 30))) return backFrom(place, paymentId, "notPossible");
  const result = await askRefund(admin, paymentId, z.boolean().parse(again));
  const notice = { asked: "refundAsked", refused: "refundRefused", unconfirmed: "refundUnconfirmed", notDue: "notPossible", alreadyAsked: "notPossible", noProvider: "notPossible" } as const;
  return backFrom(place, paymentId, notice[result]);
}

export async function refundByHandAction(rawId: string, place: string) {
  const admin = await requireAdmin();
  const paymentId = id.parse(rawId);
  const result = await recordRefund(admin, paymentId);
  return backFrom(place, paymentId, result.ok ? "refundRecorded" : "notPossible");
}
