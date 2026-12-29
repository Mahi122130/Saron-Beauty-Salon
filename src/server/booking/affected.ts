import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { lockStylists, Refusal } from "./transaction";
import type { Db } from "./slots";

const select = { id: true, reference: true, startsAt: true, endsAt: true, contactName: true, serviceId: true, serviceNames: true, stylistId: true } as const;
export type AffectedVisit = Prisma.BookingGetPayload<{ select: typeof select }>;

/** Stops the calendar while its rules change: every booking waits for the same lock. */
export async function lockAllStylists(tx: Db, now: Date) {
  const ids = (await tx.stylist.findMany({ select: { id: true } })).map((s) => s.id);
  await lockStylists(tx, ids, now);
  return ids;
}

/** Visits that are still to come. Call it after locking the stylists, which also ends expired holds. */
export const comingVisits = (tx: Db, now: Date, where: Prisma.BookingWhereInput = {}) =>
  tx.booking.findMany({
    where: { AND: [where, { endsAt: { gt: now }, status: { in: ["HELD", "CONFIRMED"] } }] },
    orderBy: { startsAt: "asc" },
    select,
  });

/** Names exactly these visits at these times, so that a confirmation never covers one the admin did not see. */
export const visitsDigest = (visits: readonly AffectedVisit[]) =>
  createHash("sha256").update(visits.map((v) => `${v.id}@${v.startsAt.toISOString()}`).sort().join()).digest("base64url").slice(0, 22);

/** Undoes the change and shows the visits it touches, until the admin has confirmed that very list. */
export function mustConfirm(visits: readonly AffectedVisit[], confirmed: string | undefined) {
  if (visits.length > 0 && visitsDigest(visits) !== confirmed) throw new Refusal("affected", visits);
}
