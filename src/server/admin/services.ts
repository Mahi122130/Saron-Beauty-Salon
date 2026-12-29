import "server-only";
import { routing, type AppLocale } from "@/i18n/routing";
import { changeBooking, Refusal } from "../booking/transaction";
import type { Db } from "../booking/slots";
import { getDb } from "../db";
import { removeFile, swapPhoto, withPhoto, type StoredPhoto } from "../media/photos";
import type { Admin } from "./access";
import { audit, changesBetween } from "./audit";

export type Texts<T> = Record<AppLocale, T & { reviewed: boolean }>;
export type ServiceDetails = {
  priceSantim: number;
  durationMin: number;
  isActive: boolean;
  sortOrder: number;
  texts: Texts<{ name: string; description: string }>;
  photo: StoredPhoto | null;
  removePhoto: boolean;
};

export const listServices = (_: Admin) =>
  getDb().service.findMany({ orderBy: [{ sortOrder: "asc" }, { slug: "asc" }], include: { translations: true, image: true, _count: { select: { stylists: true } } } });

export const getService = (_: Admin, id: string) => getDb().service.findUnique({ where: { id }, include: { translations: true, image: true } });

/** For the web address of a service or stylist. It is made once and stays, so that links keep working. */
export async function newSlug(name: string, taken: (slug: string) => Promise<unknown>) {
  const base = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item";
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (slug !== "any" && !(await taken(slug))) return slug; // "any" means any stylist in the booking address
  }
}

export const textRows = <T extends object>(texts: Texts<T>) =>
  routing.locales.map((locale) => {
    const { reviewed, ...text } = texts[locale];
    return { locale, ...text, needsReview: !reviewed };
  });

/** Visits already booked keep their price, length and name. */
export async function saveService(admin: Admin, id: string | null, details: ServiceDetails) {
  const { texts, photo, removePhoto, ...values } = details;
  const result = await withPhoto(photo, () =>
    changeBooking<{ id: string; oldPath: string | null }, "invalid">(async (tx: Db) => {
      const before = id ? await tx.service.findUnique({ where: { id }, include: { translations: true } }) : null;
      if (id && !before) throw new Refusal("invalid");
      const { id: imageId, oldPath } = await swapPhoto(tx, before?.imageId ?? null, photo, removePhoto);
      const rows = textRows(texts);
      const saved = before
        ? await tx.service.update({ where: { id: before.id }, data: { ...values, imageId } })
        : await tx.service.create({ data: { ...values, imageId, slug: await newSlug(texts.en.name, (slug) => tx.service.findUnique({ where: { slug } })) } });
      for (const { locale, ...text } of rows) {
        await tx.serviceTranslation.upsert({ where: { serviceId_locale: { serviceId: saved.id, locale } }, create: { serviceId: saved.id, locale, ...text }, update: text });
      }
      await audit(tx, admin, before ? "service.save" : "service.create", "Service", saved.id, {
        ...changesBetween(before ?? {}, values),
        ...textChanges(before?.translations ?? [], rows),
        ...((photo || removePhoto) && { photo: true as const }),
      });
      return { id: saved.id, oldPath };
    }),
  );
  if (result.ok) await removeFile(result.value.oldPath);
  return result;
}

/** Which languages were changed. The texts themselves are on the page and would only bloat the log. */
export function textChanges(before: readonly { locale: AppLocale }[], after: readonly { locale: AppLocale }[]) {
  const changed = after.filter((row) => {
    const old = before.find((b) => b.locale === row.locale) as Record<string, unknown> | undefined;
    return Object.entries(row).some(([k, v]) => old?.[k] !== v);
  });
  return Object.fromEntries(changed.map((row) => [`text_${row.locale}`, true as const]));
}
