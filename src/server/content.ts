import "server-only";
import { cache } from "react";
import type { AppLocale } from "@/i18n/routing";
import { sampleBio } from "../../prisma/seed-data";
import { getDb } from "./db";

/** Shared by the header, footer and page within one request. */
export const getSiteInfo = cache(async (locale: AppLocale) => {
  const [settings, text] = await Promise.all([
    getDb().siteSettings.findUnique({ where: { id: 1 }, select: { phone: true, whatsapp: true } }),
    getDb().siteSettingsTranslation.findUnique({ where: { locale }, select: { address: true, aboutText: true } }),
  ]);
  return settings && text ? { ...settings, ...text } : null;
});

export async function getActiveServices(locale: AppLocale) {
  const rows = await getDb().serviceTranslation.findMany({
    where: { locale, service: { isActive: true } },
    orderBy: { service: { sortOrder: "asc" } },
    select: {
      name: true,
      description: true,
      service: { select: { id: true, slug: true, priceSantim: true, durationMin: true } },
    },
  });
  return rows.map(({ service, name, description }) => ({ ...service, name, description }));
}

export async function getOpening(now: Date) {
  const [hours, closure] = await Promise.all([
    getDb().businessHours.findMany(),
    getDb().timeOff.findFirst({
      where: { stylistId: null, startsAt: { lte: now }, endsAt: { gt: now } },
      select: { id: true },
    }),
  ]);
  return { hours, closedForNow: closure !== null };
}

export async function getActiveStylists(locale: AppLocale) {
  const rows = await getDb().stylistTranslation.findMany({
    where: { locale, stylist: { isActive: true } },
    orderBy: { stylist: { sortOrder: "asc" } },
    select: {
      name: true,
      bio: true,
      stylist: {
        select: {
          id: true,
          services: {
            where: { service: { isActive: true } },
            orderBy: { service: { sortOrder: "asc" } },
            select: { service: { select: { translations: { where: { locale }, select: { name: true } } } } },
          },
        },
      },
    },
  });
  return rows.map(({ stylist, name, bio }) => ({
    id: stylist.id,
    name,
    bio,
    isSample: bio === sampleBio[locale],
    services: stylist.services.flatMap((s) => s.service.translations.map((text) => text.name)),
  }));
}
