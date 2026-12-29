import "server-only";
import { randomBytes } from "node:crypto";
import { fitsHours } from "@/lib/slots";
import { comingVisits, mustConfirm } from "../booking/affected";
import { changeBooking, lockStylists, Refusal } from "../booking/transaction";
import { getAuth } from "../auth/auth";
import { createUserWithPassword } from "../auth/create-user";
import { getDb } from "../db";
import { removeFile, swapPhoto, withPhoto, type StoredPhoto } from "../media/photos";
import type { Admin } from "./access";
import { audit, changesBetween } from "./audit";
import { newSlug, textChanges, textRows, type Texts } from "./services";

export type Shift = { weekday: number; startMin: number; endMin: number };
export type StylistDetails = {
  isActive: boolean;
  sortOrder: number;
  serviceIds: string[];
  shifts: Shift[];
  texts: Texts<{ name: string; bio: string }>;
  photo: StoredPhoto | null;
  removePhoto: boolean;
};

export const listStylists = (_: Admin) =>
  getDb().stylist.findMany({
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    include: { translations: true, photo: true, user: { select: { isActive: true } }, _count: { select: { services: true } } },
  });

export const getStylist = (_: Admin, id: string) =>
  getDb().stylist.findUnique({
    where: { id },
    include: { translations: true, photo: true, services: true, hours: { orderBy: { startMin: "asc" } }, user: { select: { email: true, isActive: true } } },
  });

/** Coming visits that the stylist could no longer do are shown first. They stay booked until the admin acts on them. */
export async function saveStylist(admin: Admin, id: string | null, details: StylistDetails, confirmed?: string, now = new Date()) {
  const { texts, photo, removePhoto, serviceIds, shifts, ...values } = details;
  const result = await withPhoto(photo, () =>
    changeBooking<{ id: string; oldPath: string | null }, "affected" | "invalid">(async (tx) => {
      if (id) await lockStylists(tx, [id], now);
      const before = id ? await tx.stylist.findUnique({ where: { id }, include: { translations: true, hours: true, services: true } }) : null;
      if (id && !before) throw new Refusal("invalid");
      if (before) {
        const hours = await tx.businessHours.findMany();
        const visits = await comingVisits(tx, now, { stylistId: before.id });
        const offered = before.services.map((s) => s.serviceId);
        const lost = (v: (typeof visits)[number]) =>
          (before.isActive && !values.isActive) ||
          (fitsHours(v, hours, before.hours) && !fitsHours(v, hours, shifts)) ||
          (offered.includes(v.serviceId) && !serviceIds.includes(v.serviceId));
        mustConfirm(visits.filter(lost), confirmed);
      }
      const { id: photoId, oldPath } = await swapPhoto(tx, before?.photoId ?? null, photo, removePhoto);
      const saved = before
        ? await tx.stylist.update({ where: { id: before.id }, data: { ...values, photoId } })
        : await tx.stylist.create({ data: { ...values, photoId, slug: await newSlug(texts.en.name, (slug) => tx.stylist.findUnique({ where: { slug } })) } });
      const stylistId = saved.id;
      const rows = textRows(texts);
      for (const { locale, ...text } of rows) {
        await tx.stylistTranslation.upsert({ where: { stylistId_locale: { stylistId, locale } }, create: { stylistId, locale, ...text }, update: text });
      }
      await tx.stylistService.deleteMany({ where: { stylistId } });
      await tx.stylistService.createMany({ data: serviceIds.map((serviceId) => ({ stylistId, serviceId })) });
      await tx.stylistHours.deleteMany({ where: { stylistId } });
      await tx.stylistHours.createMany({ data: shifts.map((s) => ({ stylistId, ...s })) });

      const week = (list: readonly Shift[]) => list.map((s) => `${s.weekday}:${s.startMin}-${s.endMin}`).sort().join();
      const services = (list: readonly string[]) => [...list].sort().join();
      await audit(tx, admin, before ? "stylist.save" : "stylist.create", "Stylist", stylistId, {
        ...changesBetween(before ?? {}, values),
        ...textChanges(before?.translations ?? [], rows),
        ...(week(before?.hours ?? []) !== week(shifts) && { hours: true as const }),
        ...(services(before?.services.map((s) => s.serviceId) ?? []) !== services(serviceIds) && { services: true as const }),
        ...((photo || removePhoto) && { photo: true as const }),
      });
      return { id: stylistId, oldPath };
    }),
  );
  if (result.ok) await removeFile(result.value.oldPath);
  return result;
}

/** Gives a stylist their own sign-in. Nobody learns the first password: an email lets the stylist choose one. */
export async function createStylistAccount(admin: Admin, stylistId: string, email: string) {
  const db = getDb();
  const stylist = await db.stylist.findUnique({ where: { id: stylistId }, include: { translations: { where: { locale: "en" } } } });
  if (!stylist || stylist.userId) return "invalid" as const;
  if (await db.user.findUnique({ where: { email: email.toLowerCase() } })) return "emailUnusable" as const;
  const user = await createUserWithPassword({ email, name: stylist.translations[0]?.name ?? stylist.slug, password: randomBytes(32).toString("base64url"), role: "STYLIST" });
  const linked = await db.$transaction(async (tx) => {
    const { count } = await tx.stylist.updateMany({ where: { id: stylistId, userId: null }, data: { userId: user.id } });
    if (count > 0) await audit(tx, admin, "stylist.accountCreate", "Stylist", stylistId);
    return count > 0;
  });
  if (!linked) {
    await db.user.delete({ where: { id: user.id } });
    return "invalid" as const;
  }
  await getAuth().api.requestPasswordReset({ body: { email: user.email } });
  return "created" as const;
}

/** Ends the stylist's access at once. Their profile and visits stay. */
export async function removeStylistAccount(admin: Admin, stylistId: string) {
  return getDb().$transaction(async (tx) => {
    const stylist = await tx.stylist.findUnique({ where: { id: stylistId } });
    if (!stylist?.userId) return false;
    await tx.stylist.update({ where: { id: stylistId }, data: { userId: null } });
    await tx.user.delete({ where: { id: stylist.userId } });
    await audit(tx, admin, "stylist.accountRemove", "Stylist", stylistId);
    return true;
  });
}
