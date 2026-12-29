import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { changeBooking, Refusal } from "../booking/transaction";
import { getDb } from "../db";
import { removeFile, withPhoto, type StoredPhoto } from "../media/photos";
import type { Admin } from "./access";
import { audit } from "./audit";
import { textRows, type Texts } from "./services";

const parts = { media: { include: { translations: true } } } as const;
export const listGallery = (_: Admin) => getDb().galleryItem.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: parts });
export const getGalleryItem = (_: Admin, id: string) => getDb().galleryItem.findUnique({ where: { id }, include: parts });

export type GalleryDetails = { isVisible: boolean; sortOrder: number; texts: Texts<{ alt: string }> };

export async function addGalleryPhoto(admin: Admin, photo: StoredPhoto, { texts, ...values }: GalleryDetails) {
  return withPhoto(photo, () =>
    changeBooking<void, "invalid">(async (tx) => {
      const item = await tx.galleryItem.create({ data: { ...values, media: { create: { ...photo, translations: { create: textRows(texts) } } } } });
      await audit(tx, admin, "gallery.add", "GalleryItem", item.id);
    }),
  );
}

export async function saveGalleryItem(admin: Admin, id: string, { texts, ...values }: GalleryDetails) {
  return changeBooking<void, "invalid">(async (tx) => {
    const item = await tx.galleryItem.findUnique({ where: { id } });
    if (!item) throw new Refusal("invalid");
    await tx.galleryItem.update({ where: { id }, data: values });
    for (const { locale, ...text } of textRows(texts)) {
      const mediaId_locale = { mediaId: item.mediaId, locale: locale as AppLocale };
      await tx.mediaTranslation.upsert({ where: { mediaId_locale }, create: { ...mediaId_locale, ...text }, update: text });
    }
    await audit(tx, admin, "gallery.save", "GalleryItem", id);
  });
}

/** Deletes the picture itself as well, for example when someone in it takes back their consent. */
export async function removeGalleryPhoto(admin: Admin, id: string) {
  const path = await getDb().$transaction(async (tx) => {
    const item = await tx.galleryItem.findUnique({ where: { id }, include: { media: true } });
    if (!item) return null;
    await tx.mediaAsset.delete({ where: { id: item.mediaId } });
    await audit(tx, admin, "gallery.remove", "GalleryItem", id);
    return item.media.path;
  });
  await removeFile(path);
  return path !== null;
}

export async function showStockPhotos(admin: Admin, galleryShowsStock: boolean) {
  await getDb().$transaction(async (tx) => {
    const before = await tx.siteSettings.findUniqueOrThrow({ where: { id: 1 } });
    if (before.galleryShowsStock === galleryShowsStock) return;
    await tx.siteSettings.update({ where: { id: 1 }, data: { galleryShowsStock } });
    await audit(tx, admin, "settings.save", "SiteSettings", "1", { galleryShowsStock: [before.galleryShowsStock, galleryShowsStock] });
  });
}
