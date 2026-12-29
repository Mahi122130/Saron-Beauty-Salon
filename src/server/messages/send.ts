import "server-only";
import type { Booking, Message } from "@/generated/prisma/client";
import { getDb } from "../db";
import { getEmailAdapter } from "../email/adapter";
import { logError } from "../log";
import { payloadSchema, TEMPLATES, type Template } from "./queue";
import { buildVisitEmail } from "./visit-email";

const MINUTE = 60_000;
const BATCH = 20;
/** Waiting time after each failed try. After the last one the message is given up. */
const RETRY_AFTER_MIN = [1, 5, 30, 120, 720];
/** Longer than any sending can take, so that two runs never send the same message side by side. */
const LEASE_MIN = 10;

/** Things may have changed since the message was queued. News about an old state is not sent. */
function isStillTrue(template: Template, startsAt: Date, booking: Booking, now: Date) {
  const asBooked = booking.status === "CONFIRMED" && booking.startsAt.getTime() === startsAt.getTime();
  if (template === "booked" || template === "moved") return asBooked;
  if (template === "reminder") return asBooked && startsAt > now;
  return template !== "cancelled" || booking.status === "CANCELLED";
}

async function deliver(message: Message, now: Date) {
  const db = getDb();
  const drop = () => db.message.update({ where: { id: message.id }, data: { status: "CANCELLED", cancelledAt: now } });
  const template = TEMPLATES.find((t) => t === message.template);
  const booking = message.bookingId
    ? await db.booking.findUnique({
        where: { id: message.bookingId },
        include: { stylist: { select: { translations: { where: { locale: message.locale }, select: { name: true } } } } },
      })
    : null;
  if (!template || !booking) return void (await drop());
  const { startsAt, amountSantim } = payloadSchema.parse(message.payload);
  if (!isStillTrue(template, startsAt, booking, now)) return void (await drop());
  const email = await buildVisitEmail(template, message.locale, booking, { stylistName: booking.stylist.translations[0]?.name ?? "", amountSantim });
  await getEmailAdapter().send({ to: message.recipient, ...email });
  await db.message.update({ where: { id: message.id }, data: { status: "SENT", sentAt: new Date(), lastError: null } });
}

/** Sends what is due. A message whose sending is cut off halfway is tried again later, so it can arrive twice. */
export async function sendDueMessages(now = new Date()) {
  const db = getDb();
  // Each run takes its own messages, and leaves alone those that another run has just taken.
  const due = await db.$queryRaw<{ id: string }[]>`
    UPDATE "Message" SET "attempts" = "attempts" + 1, "nextAttemptAt" = ${new Date(now.getTime() + LEASE_MIN * MINUTE)}
    WHERE "id" IN (
      SELECT "id" FROM "Message" WHERE "status" = 'QUEUED' AND "nextAttemptAt" <= ${now}
      ORDER BY "nextAttemptAt" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
    ) RETURNING "id"`;
  const messages = await db.message.findMany({ where: { id: { in: due.map((d) => d.id) } } });
  let failed = 0;
  await Promise.all(
    messages.map((message) =>
      deliver(message, now).catch(async (error: unknown) => {
        failed++;
        logError("message.send", error);
        const wait = RETRY_AFTER_MIN[message.attempts - 1];
        const { name, code } = error as { name?: string; code?: string };
        await db.message.updateMany({
          where: { id: message.id, status: "QUEUED" },
          data: {
            lastError: `${name ?? "Error"} ${code ?? ""}`.trim().slice(0, 100), // never the text: it can hold an address
            ...(wait ? { nextAttemptAt: new Date(now.getTime() + wait * MINUTE) } : { status: "FAILED" }),
          },
        });
      }),
    ),
  );
  return { taken: messages.length, failed };
}
