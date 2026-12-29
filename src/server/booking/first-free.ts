import "server-only";
import { getDb } from "@/server/db";
import { findSlots, type Slot } from "./slots";

/** The first time at which each stylist could take a visit, for the shortest service they offer. */
export async function firstFreeTimes(now: Date) {
  const db = getDb();
  const rows = await db.stylist.findMany({
    where: { isActive: true },
    select: { id: true, services: { where: { service: { isActive: true } }, select: { service: { select: { durationMin: true } } } } },
  });
  const byDuration = new Map<number, string[]>();
  for (const { id, services } of rows) {
    if (services.length === 0) continue;
    const shortest = Math.min(...services.map((s) => s.service.durationMin));
    byDuration.set(shortest, [...(byDuration.get(shortest) ?? []), id]);
  }
  const first = new Map<string, Slot>();
  for (const [durationMin, stylistIds] of byDuration) {
    for (const slot of await findSlots(db, { stylistIds, durationMin, now })) {
      for (const id of slot.stylistIds) if (!first.has(id)) first.set(id, slot);
      if (stylistIds.every((id) => first.has(id))) break;
    }
  }
  return first;
}
