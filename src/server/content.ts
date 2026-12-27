import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { getDb } from "./db";

export async function getSiteInfo(locale: AppLocale) {
  const [settings, text] = await Promise.all([
    getDb().siteSettings.findUnique({ where: { id: 1 }, select: { phone: true, whatsapp: true } }),
    getDb().siteSettingsTranslation.findUnique({ where: { locale }, select: { address: true, aboutText: true } }),
  ]);
  return settings && text ? { ...settings, ...text } : null;
}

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
