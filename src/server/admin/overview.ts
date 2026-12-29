import "server-only";
import { getDb } from "../db";
import type { Admin } from "./access";

/** What waits for a person. */
export async function getTasks(_: Admin, now = new Date()) {
  const db = getDb();
  const needsReview = { where: { needsReview: true } };
  const [refunds, unmarked, failedMessages, ...texts] = await Promise.all([
    db.payment.count({ where: { status: "REFUND_DUE" } }),
    db.booking.count({ where: { status: "CONFIRMED", endsAt: { lt: now } } }),
    db.message.count({ where: { status: "FAILED", booking: { startsAt: { gt: now } } } }),
    db.serviceTranslation.count(needsReview),
    db.stylistTranslation.count(needsReview),
    db.siteSettingsTranslation.count(needsReview),
    db.mediaTranslation.count(needsReview),
  ]);
  return { refunds, unmarked, failedMessages, texts: texts.reduce((a, b) => a + b, 0) };
}
