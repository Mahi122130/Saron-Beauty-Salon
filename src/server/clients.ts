import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { getDb } from "./db";

/**
 * Saves a signed-in client's own details. Other clients with the same phone are neither changed, linked
 * nor mentioned: the number has not been verified. An admin can merge duplicates.
 */
export async function saveOwnContactDetails(
  user: { id: string; email: string },
  details: { name: string; phone: string; locale: AppLocale },
) {
  const db = getDb();
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name: details.name, locale: details.locale } }),
    db.client.upsert({
      where: { userId: user.id },
      create: { userId: user.id, email: user.email, ...details },
      update: details,
    }),
  ]);
}
