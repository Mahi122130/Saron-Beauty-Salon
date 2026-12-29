import "server-only";
import { cache } from "react";
import type { AppLocale } from "@/i18n/routing";
import { addisNow, nextChange, openingStatus, openPeriods } from "@/lib/opening";
import { addDays, addisDate, addisTime } from "@/lib/slots";
import { getDb } from "./db";

/** Shared by the header, footer and page within one request. */
export const getSiteInfo = cache(async (locale: AppLocale) => {
  const [settings, text] = await Promise.all([
    getDb().siteSettings.findUnique({ where: { id: 1 }, select: { phone: true, whatsapp: true, latitude: true, longitude: true, keepClientsMonths: true } }),
    getDb().siteSettingsTranslation.findUnique({ where: { locale }, select: { address: true, aboutText: true } }),
  ]);
  if (!settings || !text) return null;
  const { latitude, longitude, ...contact } = settings;
  return { ...contact, ...text, position: latitude && longitude ? { latitude: latitude.toNumber(), longitude: longitude.toNumber() } : null };
});

/** The weekly hours. Shared by the footer and page within one request, like the services. */
export const getWeek = cache(() => getDb().businessHours.findMany());

export const getActiveServices = cache(async (locale: AppLocale) => {
  const rows = await getDb().serviceTranslation.findMany({
    where: { locale, service: { isActive: true } },
    orderBy: { service: { sortOrder: "asc" } },
    select: {
      name: true,
      description: true,
      service: { select: { id: true, slug: true, priceSantim: true, durationMin: true, image: { select: { path: true } } } },
    },
  });
  return rows.map(({ service: { image, ...service }, name, description }) => ({ ...service, image: image?.path ?? null, name, description }));
});

/** The weekly hours, today's hours after closures, and whether the salon is open now. */
export async function getOpening(now: Date) {
  const [hours, closures] = await Promise.all([
    getWeek(),
    getDb().timeOff.findMany({ where: { stylistId: null, endsAt: { gt: now } }, select: { startsAt: true, endsAt: true } }),
  ]);
  return {
    hours,
    today: { weekday: addisNow(now).weekday, periods: openPeriods(hours, closures, now).periods },
    status: openingStatus(hours, closures, now),
    now,
    nextChange: nextChange(hours, closures, now),
  };
}

/** The days on which the salon is open, as far ahead as it takes bookings. */
export async function getOpenDays(now: Date) {
  const [settings, hours, closures] = await Promise.all([
    getDb().siteSettings.findUnique({ where: { id: 1 }, select: { maxAdvanceDays: true } }),
    getWeek(),
    getDb().timeOff.findMany({ where: { stylistId: null, endsAt: { gt: now } }, select: { startsAt: true, endsAt: true } }),
  ]);
  return Array.from({ length: (settings?.maxAdvanceDays ?? -1) + 1 }, (_, i) => addDays(addisDate(now), i)).filter(
    (day) => openPeriods(hours, closures, addisTime(day)).periods.length > 0,
  );
}

/** The booking rule shown in the terms. */
export async function getBookingRules() {
  return getDb().siteSettings.findUnique({ where: { id: 1 }, select: { changeCutoffMin: true } });
}

/** The salon's own photos, and whether the stock photos are still shown beside them. */
export async function getGallery(locale: AppLocale) {
  const [settings, items] = await Promise.all([
    getDb().siteSettings.findUnique({ where: { id: 1 }, select: { galleryShowsStock: true } }),
    getDb().galleryItem.findMany({
      where: { isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, media: { select: { path: true, width: true, height: true, translations: { where: { locale }, select: { alt: true } } } } },
    }),
  ]);
  return {
    showsStock: settings?.galleryShowsStock ?? true,
    own: items.map(({ id, media: { translations, ...photo } }) => ({ id, ...photo, alt: translations[0]?.alt ?? "" })),
  };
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
          slug: true,
          photo: { select: { path: true } },
          services: {
            where: { service: { isActive: true } },
            orderBy: { service: { sortOrder: "asc" } },
            select: { service: { select: { slug: true, translations: { where: { locale }, select: { name: true } } } } },
          },
        },
      },
    },
  });
  return rows.map(({ stylist, name, bio }) => ({
    id: stylist.id,
    slug: stylist.slug,
    photo: stylist.photo?.path ?? null,
    name,
    bio,
    services: stylist.services.flatMap((s) => s.service.translations.map((text) => ({ slug: s.service.slug, name: text.name }))),
  }));
}
