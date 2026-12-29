import "server-only";
import { randomInt } from "node:crypto";
import type { AppLocale } from "@/i18n/routing";
import { depositFor } from "@/lib/deposit";
import { announceVisit, scheduleReminder } from "../messages/queue";
import { bookableStylists, findSlots, type Db } from "./slots";
import { changeBooking, lockStylists, Refusal } from "./transaction";

export const HOLD_MINUTES = 10;
/** Stops one number from filling the calendar. Listed in LAUNCH_CHECKLIST.md. */
export const MAX_UPCOMING_PER_PHONE = 5;

// Without 0, O, 1, I and L, which are easily confused when read out on the phone.
const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

async function newReference(tx: Db) {
  for (;;) {
    const reference = Array.from({ length: 7 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
    if (!(await tx.booking.findUnique({ where: { reference }, select: { id: true } }))) return reference;
  }
}

export type NewBooking = {
  /** Made with the form. Sending the same form twice then gives one booking. */
  requestId: string;
  serviceId: string;
  /** Null means any stylist who is free. */
  stylistId: string | null;
  date: string;
  minutes: number;
  /** The price the client saw. */
  priceSantim: number;
  name: string;
  phone: string;
  email?: string;
  note?: string;
  locale: AppLocale;
  /** A signed-in client. Never set for guests or staff. */
  account?: { id: string; email: string } | null;
  /** The deposit the client saw and chose to pay. The time is then held instead of booked at once. */
  depositSantim?: number;
  /** The admin who books for someone on the phone or in the salon. The limits for visitors do not apply. */
  staffId?: string;
  now?: Date;
};

/** A guest joins an earlier client only with the same phone and name, and never one who has an account. */
async function clientFor(tx: Db, { name, phone, locale, account }: NewBooking) {
  if (account) {
    return tx.client.upsert({
      where: { userId: account.id },
      create: { userId: account.id, email: account.email, name, phone, locale },
      update: {},
      select: { id: true },
    });
  }
  const known = await tx.client.findFirst({
    where: { phone, name, userId: null, mergedIntoId: null, anonymizedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return known ?? tx.client.create({ data: { name, phone, locale }, select: { id: true } });
}

export async function createBooking(input: NewBooking) {
  const now = input.now ?? new Date();
  return changeBooking<{ id: string; reference: string; manageTokenVersion: number }, "taken" | "limit" | "changed" | "unavailable">(async (tx) => {
    // Requests from one phone number wait for each other, so that the limit and the client match hold.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${input.phone}, 0))`;
    const sent = await tx.booking.findUnique({ where: { id: input.requestId } });
    if (sent) {
      if (sent.contactPhone === input.phone && sent.serviceId === input.serviceId) return sent;
      throw new Refusal("unavailable");
    }

    const service = await tx.service.findFirst({ where: { id: input.serviceId, isActive: true }, include: { translations: true } });
    const candidates = await bookableStylists(tx, input.serviceId, input.stylistId);
    if (!service || candidates.length === 0) throw new Refusal("unavailable");
    if (service.priceSantim !== input.priceSantim) throw new Refusal("changed");
    const settings = await tx.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
    const hold = input.depositSantim !== undefined;
    const deposit = settings.depositsEnabled ? depositFor(service.priceSantim, settings.depositPercent) : 0;
    if (hold && (deposit === 0 || deposit !== input.depositSantim)) throw new Refusal("changed");
    const upcoming = await tx.booking.count({
      where: {
        contactPhone: input.phone,
        startsAt: { gt: now },
        OR: [{ status: "CONFIRMED" }, { status: "HELD", holdExpiresAt: { gt: now } }],
      },
    });
    if (!input.staffId && upcoming >= MAX_UPCOMING_PER_PHONE) throw new Refusal("limit");

    // For "any stylist" all of them are locked, so the least busy one who is still free gets the visit.
    await lockStylists(tx, candidates, now);
    const slots = await findSlots(tx, { stylistIds: candidates, durationMin: service.durationMin, now, date: input.date, byStaff: Boolean(input.staffId) });
    const slot = slots.find((s) => s.minutes === input.minutes);
    if (!slot) throw new Refusal("taken");

    const client = await clientFor(tx, input);
    const booking = await tx.booking.create({
      data: {
        id: input.requestId,
        reference: await newReference(tx),
        clientId: client.id,
        serviceId: service.id,
        stylistId: slot.stylistIds[0]!,
        anyStylist: input.stylistId === null,
        startsAt: slot.startsAt,
        endsAt: new Date(slot.startsAt.getTime() + service.durationMin * 60_000),
        contactName: input.name,
        contactPhone: input.phone,
        contactEmail: input.email ?? input.account?.email,
        serviceNames: Object.fromEntries(service.translations.map((t) => [t.locale, t.name])),
        priceSantim: service.priceSantim,
        durationMin: service.durationMin,
        locale: input.locale,
        clientNote: input.note,
        ...(hold
          ? {
              status: "HELD" as const,
              holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000),
              depositSantim: deposit,
              depositTerms: {
                changeCutoffMin: settings.changeCutoffMin,
                refundBeforeCutoff: settings.refundBeforeCutoff,
                refundAfterCutoff: settings.refundAfterCutoff,
                refundNoShow: settings.refundNoShow,
              },
            }
          : { status: "CONFIRMED" as const }),
      },
    });
    if (input.staffId) await tx.auditLog.create({ data: { actorId: input.staffId, action: "booking.create", entity: "Booking", entityId: booking.id } });
    // A held visit is announced once its deposit has arrived.
    if (!hold) {
      await announceVisit(tx, "booked", booking, now);
      await scheduleReminder(tx, booking, now);
    }
    return booking;
  });
}
