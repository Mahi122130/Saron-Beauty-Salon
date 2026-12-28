import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { getDb } from "../db";
import { readManageToken } from "./link";
import { bookableStylists, findSlots, type Db } from "./slots";
import { changeBooking, lockStylists, Refusal } from "./transaction";

type Change = "invalid" | "tooLate" | "taken";

/** What the holder of a private link may see, or null when the link is wrong or was replaced. */
export async function openManageLink(token: string, locale: AppLocale, now = new Date()) {
  const link = readManageToken(token);
  if (!link) return null;
  const [booking, settings] = await Promise.all([
    getDb().booking.findUnique({
      where: { id: link.id, manageTokenVersion: link.version },
      include: { stylist: { select: { slug: true, translations: { where: { locale }, select: { name: true } } } } },
    }),
    getDb().siteSettings.findUniqueOrThrow({ where: { id: 1 }, select: { changeCutoffMin: true } }),
  ]);
  if (!booking) return null;
  const { stylist, serviceNames, ...visit } = booking;
  const changeUntil = new Date(visit.startsAt.getTime() - settings.changeCutoffMin * 60_000);
  const status = visit.status === "HELD" && visit.holdExpiresAt! <= now ? ("EXPIRED" as const) : visit.status;
  const inTime = now < changeUntil;
  return {
    id: visit.id,
    reference: visit.reference,
    status,
    startsAt: visit.startsAt,
    durationMin: visit.durationMin,
    priceSantim: visit.priceSantim,
    contactName: visit.contactName,
    serviceId: visit.serviceId,
    serviceName: (serviceNames as Record<string, string>)[locale] ?? "",
    anyStylist: visit.anyStylist,
    stylistSlug: stylist.slug,
    stylistName: stylist.translations[0]?.name ?? "",
    changeUntil,
    isUpcoming: visit.startsAt > now && (status === "CONFIRMED" || status === "HELD"),
    canCancel: inTime && (status === "CONFIRMED" || status === "HELD"),
    canMove: inTime && status === "CONFIRMED",
  };
}

export type Visit = NonNullable<Awaited<ReturnType<typeof openManageLink>>>;

/** Reads the booking again under a lock, so that a link replaced a moment ago no longer works. */
async function lockVisit(tx: Db, token: string, now: Date) {
  const link = readManageToken(token);
  if (!link) throw new Refusal("invalid");
  await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${link.id} FOR UPDATE`;
  const booking = await tx.booking.findUnique({ where: { id: link.id, manageTokenVersion: link.version } });
  if (!booking) throw new Refusal("invalid");
  const { changeCutoffMin } = await tx.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
  const inTime = now.getTime() < booking.startsAt.getTime() - changeCutoffMin * 60_000;
  return { booking, inTime };
}

const stopReminders = (tx: Db, bookingId: string, now: Date) =>
  tx.message.updateMany({
    where: { bookingId, status: "QUEUED", dedupeKey: { startsWith: "reminder:" } },
    data: { status: "CANCELLED", cancelledAt: now },
  });

/** Cancelling twice changes nothing the second time. */
export async function cancelVisit(token: string, now = new Date()) {
  return changeBooking<void, Change>(async (tx) => {
    const { booking, inTime } = await lockVisit(tx, token, now);
    if (booking.status === "CANCELLED") return;
    if (!["CONFIRMED", "HELD"].includes(booking.status)) throw new Refusal("invalid");
    if (!inTime) throw new Refusal("tooLate");
    await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "CLIENT" } });
    await stopReminders(tx, booking.id, now);
  });
}

/** Moves a visit in one step: if the new time is taken, the old one is kept. Price and length stay as booked. */
export async function moveVisit(
  token: string,
  to: { stylistId: string | null; date: string; minutes: number },
  now = new Date(),
) {
  return changeBooking<void, Change>(async (tx) => {
    const link = readManageToken(token);
    const seen = link && (await tx.booking.findUnique({ where: { id: link.id }, select: { serviceId: true, stylistId: true } }));
    if (!seen) throw new Refusal("invalid");
    const candidates = await bookableStylists(tx, seen.serviceId, to.stylistId);
    await lockStylists(tx, [...new Set([...candidates, seen.stylistId])], now); // stylists always before the booking
    const { booking, inTime } = await lockVisit(tx, token, now);
    if (booking.status !== "CONFIRMED") throw new Refusal("invalid");
    if (!inTime) throw new Refusal("tooLate");

    const slots = await findSlots(tx, {
      stylistIds: candidates,
      durationMin: booking.durationMin,
      now,
      date: to.date,
      ignoreBookingId: booking.id,
    });
    const slot = slots.find((s) => s.minutes === to.minutes);
    if (!slot) throw new Refusal("taken");
    // With "any stylist" the client keeps the one they have, if possible.
    const stylistId = slot.stylistIds.includes(booking.stylistId) ? booking.stylistId : slot.stylistIds[0]!;
    await tx.booking.update({
      where: { id: booking.id },
      data: {
        stylistId,
        anyStylist: to.stylistId === null,
        startsAt: slot.startsAt,
        endsAt: new Date(slot.startsAt.getTime() + booking.durationMin * 60_000),
      },
    });
    await stopReminders(tx, booking.id, now);
  });
}

/** Makes every earlier private link of a booking stop working. The caller must have checked who is asking. */
export async function replaceManageLink(bookingId: string) {
  return getDb().booking.update({
    where: { id: bookingId },
    data: { manageTokenVersion: { increment: 1 } },
    select: { id: true, manageTokenVersion: true },
  });
}
