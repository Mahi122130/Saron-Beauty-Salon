import "server-only";
import { z } from "zod";
import type { Booking, Payment } from "@/generated/prisma/client";
import type { Db } from "../booking/slots";

/** When the reminder goes out. A sample value, listed in LAUNCH_CHECKLIST.md. */
export const REMINDER_HOURS = 24;

export const TEMPLATES = ["booked", "moved", "cancelled", "reminder", "refunded", "refundDue"] as const;
export type Template = (typeof TEMPLATES)[number];

/** No names, links or tokens: those are read or made when the message is sent. */
export const payloadSchema = z.object({ startsAt: z.coerce.date(), amountSantim: z.number().int().optional() });

type Visit = Pick<Booking, "id" | "startsAt" | "contactEmail" | "locale">;

const startOf = (visit: Visit) => ({ startsAt: visit.startsAt.toISOString() });

/** Queues an email to the client in the same transaction as the change it tells about. No address, no email. */
export async function announceVisit(tx: Db, template: Exclude<Template, "reminder" | "refundDue">, visit: Visit, now: Date, payment?: Payment) {
  if (!visit.contactEmail) return;
  const once = { booked: visit.id, cancelled: visit.id, moved: `${visit.id}:${now.getTime()}`, refunded: payment?.id }[template];
  await tx.message.createMany({
    data: {
      bookingId: visit.id, channel: "EMAIL", template, locale: visit.locale, recipient: visit.contactEmail,
      payload: { ...startOf(visit), ...(payment && { amountSantim: payment.amountSantim }) },
      nextAttemptAt: now, dedupeKey: `${template}:${once}:EMAIL`,
    },
    skipDuplicates: true,
  });
}

/** One reminder for each start time. A visit booked later than the reminder would go out gets none. */
export async function scheduleReminder(tx: Db, visit: Visit, now: Date) {
  const at = new Date(visit.startsAt.getTime() - REMINDER_HOURS * 3_600_000);
  if (!visit.contactEmail || at <= now) return;
  const dedupeKey = `reminder:${visit.id}:${visit.startsAt.toISOString()}:EMAIL`;
  await tx.message.createMany({
    data: { bookingId: visit.id, channel: "EMAIL", template: "reminder", locale: visit.locale, recipient: visit.contactEmail, payload: startOf(visit), nextAttemptAt: at, dedupeKey },
    skipDuplicates: true,
  });
  // A visit moved back to an earlier time finds its old reminder, which was cancelled.
  await tx.message.updateMany({ where: { dedupeKey, status: "CANCELLED" }, data: { status: "QUEUED", cancelledAt: null, nextAttemptAt: at } });
}

export const stopReminders = (tx: Db, bookingId: string, now: Date) =>
  tx.message.updateMany({
    where: { bookingId, status: "QUEUED", dedupeKey: { startsWith: "reminder:" } },
    data: { status: "CANCELLED", cancelledAt: now },
  });

/** Tells the salon that money has to go back, if the salon has an email address in its settings. */
export async function tellSalonToRefund(tx: Db, payment: Payment) {
  const [settings, booking] = await Promise.all([
    tx.siteSettings.findUnique({ where: { id: 1 }, select: { email: true } }),
    tx.booking.findUniqueOrThrow({ where: { id: payment.bookingId } }),
  ]);
  if (!settings?.email) return;
  await tx.message.createMany({
    data: {
      bookingId: booking.id, channel: "EMAIL", template: "refundDue", locale: "en", recipient: settings.email,
      payload: { ...startOf(booking), amountSantim: payment.amountSantim }, dedupeKey: `refundDue:${payment.id}:EMAIL`,
    },
    skipDuplicates: true,
  });
}
