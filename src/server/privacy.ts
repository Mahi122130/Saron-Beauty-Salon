import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Admin } from "./admin/access";
import { audit } from "./admin/audit";
import type { Db } from "./booking/slots";
import { changeBooking, Refusal } from "./booking/transaction";
import { getDb } from "./db";

const DAY = 86_400_000;
/** An account whose email address was never confirmed cannot be used, so its details are not kept. */
const UNCONFIRMED_DAYS = 7;
const WEBHOOK_DAYS = 90;
const BATCH = 50;
/** Stands where a name was. It means the same in every language. */
export const NO_NAME = "-";

const nobody = (now: Date) => ({ userId: null, name: NO_NAME, phone: null, email: null, notes: null, anonymizedAt: now });

/**
 * Takes away who somebody was: the client record, the records merged into it, the contact details on every visit,
 * the emails and the account. What was booked and paid stays without a name, for the reports and the accounts.
 */
async function erase(tx: Db, id: string, now: Date) {
  const seen = await tx.client.findUnique({ where: { id }, select: { phone: true } });
  // Bookings take the same lock, so none can join this record while it is being emptied.
  if (seen?.phone) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${seen.phone}, 0))`;
  await tx.$queryRaw`SELECT "id" FROM "Client" WHERE "id" = ${id} FOR UPDATE`;
  await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "clientId" = ${id} ORDER BY "id" FOR UPDATE`;
  const client = await tx.client.findUnique({ where: { id }, include: { user: { select: { id: true, role: true } } } });
  if (!client || client.mergedIntoId || client.anonymizedAt) throw new Refusal("invalid");
  const mine = { booking: { clientId: id } };
  const [coming, money] = [
    await tx.booking.count({ where: { clientId: id, endsAt: { gt: now }, status: { in: ["HELD", "CONFIRMED"] } } }),
    // An unpaid deposit is followed for a day, because the money can still arrive.
    await tx.payment.count({ where: { ...mine, OR: [{ status: "REFUND_DUE" }, { purpose: "DEPOSIT", provider: { not: "SALON" }, paidAt: null, createdAt: { gt: new Date(now.getTime() - DAY) } }] } }),
  ];
  if (coming > 0 || money > 0) throw new Refusal("stillNeeded");
  await tx.message.deleteMany({ where: mine });
  await tx.booking.updateMany({
    where: { clientId: id },
    data: { contactName: NO_NAME, contactPhone: null, contactEmail: null, clientNote: null, manageTokenVersion: { increment: 1 } },
  });
  await tx.client.updateMany({ where: { OR: [{ id }, { mergedIntoId: id }] }, data: nobody(now) });
  if (client.user?.role === "CLIENT") await tx.user.delete({ where: { id: client.user.id } });
}

/** When someone asks the salon to delete their details. */
export const eraseClient = (admin: Admin, id: string, now = new Date()) =>
  changeBooking<void, "invalid" | "stillNeeded">(async (tx) => {
    await erase(tx, id, now);
    await audit(tx, admin, "client.erase", "Client", id);
  });

export function monthsBefore(now: Date, months: number) {
  const day = new Date(now);
  day.setUTCDate(1);
  day.setUTCMonth(day.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).getUTCDate();
  day.setUTCDate(Math.min(now.getUTCDate(), lastDay));
  return day;
}

/**
 * Runs with the other jobs. Nothing about clients goes by itself until the salon has decided for how long it keeps
 * their details (`keepClientsMonths` in the settings).
 */
export async function forgetOldData(now = new Date()) {
  const db = getDb();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const expired = { where: { expiresAt: { lt: now } } };
  await Promise.all([
    db.session.deleteMany(expired),
    db.verification.deleteMany(expired),
    db.rateLimit.deleteMany(expired),
    db.webhookEvent.deleteMany({ where: { receivedAt: { lt: ago(WEBHOOK_DAYS) } } }),
    db.user.deleteMany({ where: { role: "CLIENT", emailVerified: false, createdAt: { lt: ago(UNCONFIRMED_DAYS) }, client: null } }),
  ]);
  const settings = await db.siteSettings.findUnique({ where: { id: 1 }, select: { keepClientsMonths: true } });
  if (!settings?.keepClientsMonths) return { erased: 0 };
  const limit = monthsBefore(now, settings.keepClientsMonths);
  const inactive: Prisma.UserWhereInput = { createdAt: { lt: limit }, sessions: { none: { expiresAt: { gt: now } } } };
  const old = await db.client.findMany({
    where: {
      mergedIntoId: null,
      anonymizedAt: null,
      createdAt: { lt: limit },
      bookings: { none: { OR: [{ startsAt: { gte: limit } }, { payments: { some: { status: "REFUND_DUE" } } }] } },
      OR: [{ userId: null }, { user: inactive }],
    },
    orderBy: { createdAt: "asc" },
    take: BATCH,
    select: { id: true },
  });
  let erased = 0;
  for (const { id } of old) if ((await changeBooking<void, "invalid" | "stillNeeded">((tx) => erase(tx, id, now))).ok) erased++;
  const { count } = await db.user.deleteMany({ where: { role: "CLIENT", client: null, ...inactive } });
  return { erased: erased + count };
}
