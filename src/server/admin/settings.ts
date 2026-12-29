import "server-only";
import type { SiteSettings } from "@/generated/prisma/client";
import { getDb } from "../db";
import type { Admin } from "./access";
import { audit, changesBetween } from "./audit";
import { textChanges, textRows, type Texts } from "./services";

export type SettingsValues = Omit<SiteSettings, "id" | "updatedAt" | "galleryShowsStock" | "latitude" | "longitude"> & { latitude: number | null; longitude: number | null };

export async function getSettings(_: Admin) {
  const db = getDb();
  const [row, texts] = await Promise.all([db.siteSettings.findUniqueOrThrow({ where: { id: 1 } }), db.siteSettingsTranslation.findMany()]);
  return { ...row, latitude: row.latitude?.toNumber() ?? null, longitude: row.longitude?.toNumber() ?? null, texts };
}

/** Deposits already paid keep the terms that were accepted: those are saved on each booking. */
export async function saveSettings(admin: Admin, values: SettingsValues, texts: Texts<{ address: string; aboutText: string }>) {
  const before = await getSettings(admin);
  await getDb().$transaction(async (tx) => {
    await tx.siteSettings.update({ where: { id: 1 }, data: values });
    const rows = textRows(texts);
    for (const { locale, ...text } of rows) {
      await tx.siteSettingsTranslation.upsert({ where: { locale }, create: { locale, ...text }, update: text });
    }
    const changes = { ...changesBetween(before, values), ...textChanges(before.texts, rows) };
    if (Object.keys(changes).length > 0) await audit(tx, admin, "settings.save", "SiteSettings", "1", changes);
  });
}
