import "server-only";
import { getDb } from "./db";

export async function getAdminSummary() {
  const db = getDb();
  const needsReview = { where: { needsReview: true } };
  const [services, stylists, serviceTexts, stylistTexts, siteTexts] = await Promise.all([
    db.service.count({ where: { isActive: true } }),
    db.stylist.count({ where: { isActive: true } }),
    db.serviceTranslation.count(needsReview),
    db.stylistTranslation.count(needsReview),
    db.siteSettingsTranslation.count(needsReview),
  ]);
  return { services, stylists, textsToReview: serviceTexts + stylistTexts + siteTexts };
}
