import "server-only";
import * as data from "../../prisma/seed-data";
import { routing } from "@/i18n/routing";
import { createUserWithPassword } from "./auth/create-user";
import { getDb } from "./db";
import { getEnv } from "./env";

const LOCALES = routing.locales;

/** Adds what is missing and never overwrites, so it cannot undo changes made in the admin. */
export async function seedBusinessData() {
  await getDb().$transaction(
    async (tx) => {
      if (!(await tx.siteSettings.findUnique({ where: { id: 1 } }))) {
        await tx.siteSettings.create({ data: { id: 1, ...data.settings } });
        await tx.businessHours.createMany({ data: data.businessHours });
      }
      await tx.siteSettingsTranslation.createMany({
        data: LOCALES.map((locale) => ({ locale, ...data.settingsTexts[locale], needsReview: locale !== "en" })),
        skipDuplicates: true,
      });

      for (const [sortOrder, s] of data.services.entries()) {
        if (await tx.service.findUnique({ where: { slug: s.slug } })) continue;
        await tx.service.create({
          data: {
            slug: s.slug,
            priceSantim: s.priceEtb * 100,
            durationMin: s.durationMin,
            sortOrder,
            translations: {
              create: LOCALES.map((locale) => ({ locale, ...s.texts[locale], needsReview: locale !== "en" })),
            },
          },
        });
      }

      for (const [sortOrder, s] of data.stylists.entries()) {
        if (await tx.stylist.findUnique({ where: { slug: s.slug } })) continue;
        const services = await tx.service.findMany({ where: { slug: { in: s.services } }, select: { id: true } });
        await tx.stylist.create({
          data: {
            slug: s.slug,
            sortOrder,
            translations: {
              create: LOCALES.map((locale) => ({
                locale,
                name: s.names[locale],
                bio: s.bio[locale],
                needsReview: locale !== "en",
              })),
            },
            services: { create: services.map(({ id }) => ({ serviceId: id })) },
            hours: {
              create: data.businessHours.map((h) => ({ weekday: h.weekday, startMin: h.openMin, endMin: h.closeMin })),
            },
          },
        });
      }
    },
    { timeout: 30_000 },
  );
}

export async function seedSampleUsers(password: string) {
  const db = getDb();
  // Checked here as well as in the seed script, and against the database itself, not only the settings.
  const info = await db.databaseInfo.findUnique({ where: { id: 1 } });
  if (getEnv().APP_ENV === "live" || info?.appEnv === "live") {
    throw new Error("Sample accounts are never created on the live site.");
  }
  for (const sample of data.sampleUsers) {
    if (await db.user.findUnique({ where: { email: sample.email } })) continue;
    const user = await createUserWithPassword({ ...sample, password });
    if ("stylistSlug" in sample) {
      await db.stylist.update({ where: { slug: sample.stylistSlug }, data: { userId: user.id } });
    }
  }
}
