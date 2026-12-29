import "server-only";
import type { DayHours } from "@/lib/opening";
import { fitsHours } from "@/lib/slots";
import { comingVisits, lockAllStylists, mustConfirm } from "../booking/affected";
import { changeBooking, lockStylists, Refusal } from "../booking/transaction";
import { getDb } from "../db";
import type { Admin } from "./access";
import { audit } from "./audit";

/** Saves the opening hours. Visits that would fall outside them are shown first and stay as they are. */
export async function saveBusinessHours(admin: Admin, hours: DayHours[], confirmed?: string, now = new Date()) {
  return changeBooking<void, "affected">(async (tx) => {
    await lockAllStylists(tx, now);
    const [before, shifts, visits] = [await tx.businessHours.findMany(), await tx.stylistHours.findMany(), await comingVisits(tx, now)];
    const fits = (v: (typeof visits)[number], opening: DayHours[]) => fitsHours(v, opening, shifts.filter((s) => s.stylistId === v.stylistId));
    mustConfirm(visits.filter((v) => fits(v, before) && !fits(v, hours)), confirmed);
    await tx.businessHours.deleteMany();
    await tx.businessHours.createMany({ data: hours });
    await audit(tx, admin, "hours.save", "BusinessHours", null);
  });
}

export async function getTimeOff(_: Admin, now = new Date()) {
  const db = getDb();
  const [periods, visits] = await Promise.all([
    db.timeOff.findMany({ where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } }),
    comingVisits(db, now),
  ]);
  const blocks = (p: (typeof periods)[number], v: (typeof visits)[number]) =>
    (p.stylistId === null || p.stylistId === v.stylistId) && v.startsAt < p.endsAt && v.endsAt > p.startsAt;
  return periods.map((p) => ({ ...p, visits: visits.filter((v) => blocks(p, v)) }));
}

export type NewTimeOff = { stylistId: string | null; startsAt: Date; endsAt: Date; reason?: string };

/** Closes a period for one stylist, or for the whole salon. Visits already in it are shown first and are not cancelled. */
export async function addTimeOff(admin: Admin, period: NewTimeOff, confirmed?: string, now = new Date()) {
  return changeBooking<void, "affected" | "invalid">(async (tx) => {
    if (period.stylistId === null) await lockAllStylists(tx, now);
    else if (await tx.stylist.findUnique({ where: { id: period.stylistId } })) await lockStylists(tx, [period.stylistId], now);
    else throw new Refusal("invalid");
    const inside = { startsAt: { lt: period.endsAt }, endsAt: { gt: period.startsAt }, ...(period.stylistId && { stylistId: period.stylistId }) };
    mustConfirm(await comingVisits(tx, now, inside), confirmed);
    const { id } = await tx.timeOff.create({ data: period });
    const { startsAt, endsAt } = period;
    await audit(tx, admin, "timeOff.add", "TimeOff", id, { startsAt: [null, startsAt.toISOString()], endsAt: [null, endsAt.toISOString()] });
  });
}

export async function removeTimeOff(admin: Admin, id: string) {
  return getDb().$transaction(async (tx) => {
    const { count } = await tx.timeOff.deleteMany({ where: { id } });
    if (count > 0) await audit(tx, admin, "timeOff.remove", "TimeOff", id);
    return count > 0;
  });
}
