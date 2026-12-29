import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { AppLocale } from "@/i18n/routing";
import { changeBooking, Refusal } from "../booking/transaction";
import { getDb } from "../db";
import type { Admin } from "./access";
import { audit, changesBetween } from "./audit";

export const PAGE_SIZE = 25;

/** The digits of a number typed in any usual form, so that 0911 also finds +251 911. */
export const phoneDigits = (text: string) => (/^[\d\s+().-]+$/.test(text) ? text.replace(/\D/g, "").replace(/^(251|0)/, "") : "");

const summary = { id: true, name: true, phone: true, email: true, createdAt: true, userId: true, _count: { select: { bookings: true } } } as const;

/** People, without the records that were merged into another one. */
export async function findClients(_: Admin, { q = "", page = 1, not }: { q?: string; page?: number; not?: string }) {
  const digits = phoneDigits(q);
  const where: Prisma.ClientWhereInput = {
    mergedIntoId: null,
    anonymizedAt: null,
    ...(not && { id: { not } }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
      ],
    }),
  };
  const rows = await getDb().client.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE + 1, select: summary });
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

export async function getClient(_: Admin, id: string) {
  const client = await getDb().client.findUnique({
    where: { id },
    include: {
      user: { select: { email: true } },
      mergedFrom: { select: { id: true, name: true, mergedAt: true } },
      bookings: { orderBy: { startsAt: "desc" }, take: 100, select: { id: true, startsAt: true, status: true, serviceNames: true, contactName: true } },
    },
  });
  if (!client) return null;
  const samePhone = client.phone && !client.mergedIntoId
    ? await getDb().client.findMany({ where: { phone: client.phone, mergedIntoId: null, id: { not: id } }, orderBy: { createdAt: "asc" }, select: summary })
    : [];
  return { ...client, samePhone };
}

export type ClientDetails = { name: string; phone: string; email: string | null; locale: AppLocale; notes: string | null };

/** Past bookings keep the contact details they were made with. */
export async function saveClient(admin: Admin, id: string, details: ClientDetails) {
  return changeBooking<void, "invalid">(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Client" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.client.findUnique({ where: { id } });
    if (!before || before.mergedIntoId || before.anonymizedAt) throw new Refusal("invalid");
    // The address of someone with an account is the one they sign in with, and only they can change it.
    const after = { ...details, email: before.userId ? before.email : details.email };
    const changes = changesBetween<Omit<typeof after, "phone"> & { phone: string | null }>(before, after, ["name", "phone", "email", "notes"]);
    if (Object.keys(changes).length === 0) return;
    await tx.client.update({ where: { id }, data: after });
    await audit(tx, admin, "client.save", "Client", id, changes);
  });
}

/**
 * Joins two records of one person. All bookings move to the kept record; the contact details saved on them
 * do not change. The other record stays, marked as merged.
 */
export async function mergeClients(admin: Admin, keepId: string, otherId: string, now = new Date()) {
  return changeBooking<void, "invalid" | "hasAccount">(async (tx) => {
    if (keepId === otherId) throw new Refusal("invalid");
    const phones = (await tx.client.findMany({ where: { id: { in: [keepId, otherId] } }, select: { phone: true } })).flatMap((c) => c.phone ?? []);
    // Bookings take the same lock per phone number, so none can join the other record while it is being merged.
    for (const phone of [...new Set(phones)].sort()) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 0))`;
    await tx.$queryRaw`SELECT "id" FROM "Client" WHERE "id" IN (${keepId}, ${otherId}) ORDER BY "id" FOR UPDATE`;
    const [keep, other] = [await tx.client.findUnique({ where: { id: keepId } }), await tx.client.findUnique({ where: { id: otherId } })];
    if (!keep || !other || keep.mergedIntoId || other.mergedIntoId || keep.anonymizedAt || other.anonymizedAt) throw new Refusal("invalid");
    // Its owner would lose sight of their visits. The record with the account has to be the one that is kept.
    if (other.userId) throw new Refusal("hasAccount");
    const bookings = await tx.booking.findMany({ where: { clientId: otherId }, select: { id: true } });
    await tx.booking.updateMany({ where: { clientId: otherId }, data: { clientId: keepId } });
    await tx.client.updateMany({ where: { mergedIntoId: otherId }, data: { mergedIntoId: keepId } });
    await tx.client.update({ where: { id: otherId }, data: { mergedIntoId: keepId, mergedAt: now } });
    if (other.notes) await tx.client.update({ where: { id: keepId }, data: { notes: [keep.notes, other.notes].filter(Boolean).join("\n") } });
    await audit(tx, admin, "client.merge", "Client", keepId, { mergedId: otherId, bookingIds: bookings.map((b) => b.id) });
  });
}
