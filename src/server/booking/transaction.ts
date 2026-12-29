import "server-only";
import { getDb } from "../db";
import type { AffectedVisit } from "./affected";
import type { Db } from "./slots";

/** Thrown inside a booking transaction to undo it and tell the caller why. */
export class Refusal<R extends string> extends Error {
  constructor(
    readonly reason: R,
    /** The visits that stand in the way, for the admin to look at. */
    readonly visits: readonly AffectedVisit[] = [],
  ) {
    super(reason);
  }
}

const mentions = (error: unknown, ...codes: string[]) => {
  const e = error as { message?: string; code?: string; cause?: unknown; meta?: unknown };
  const text = `${e?.code} ${e?.message} ${JSON.stringify(e?.meta ?? null)} ${JSON.stringify(e?.cause ?? null)}`;
  return codes.some((code) => text.includes(code));
};

/** Runs one booking change. A time that the database itself refuses counts as taken, whoever took it. */
export async function changeBooking<T, R extends string>(work: (tx: Db) => Promise<T>) {
  for (let attempt = 1; ; attempt++) {
    try {
      const value = await getDb().$transaction(work, { maxWait: 10_000, timeout: 15_000 });
      return { ok: true as const, value };
    } catch (error) {
      if (error instanceof Refusal) return { ok: false as const, reason: error.reason as R, visits: error.visits };
      if (mentions(error, "booking_no_overlap", "23P01")) return { ok: false as const, reason: "taken" as const, visits: [] };
      // A deadlock with a change made outside this folder: nothing was saved, so it is safe to try again.
      if (attempt < 3 && mentions(error, "P2034", "40P01", "40001")) continue;
      throw error;
    }
  }
}

/** Locks stylists in ID order, so that two changes can never wait for each other, and frees their expired holds. */
export async function lockStylists(tx: Db, ids: readonly string[], now: Date) {
  await tx.$queryRaw`SELECT "id" FROM "Stylist" WHERE "id" = ANY(${[...ids]}) ORDER BY "id" FOR UPDATE`;
  await tx.booking.updateMany({
    where: { stylistId: { in: [...ids] }, status: "HELD", holdExpiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });
}
