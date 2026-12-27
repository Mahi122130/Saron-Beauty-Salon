import "server-only";
import { cache } from "react";
import { settings as sample } from "../../prisma/seed-data";
import { getDb } from "./db";
import { getEnv } from "./env";

/** Search engines see only the live site, and only once the sample phone numbers have been replaced. */
export const isIndexable = cache(async () => {
  if (getEnv().APP_ENV !== "live") return false;
  const settings = await getDb().siteSettings.findUnique({ where: { id: 1 }, select: { phone: true, whatsapp: true } });
  return settings !== null && settings.phone !== sample.phone && settings.whatsapp !== sample.whatsapp;
});
