import "server-only";
import { getDb } from "../db";
import type { Admin } from "./access";

/** Backups run every night, so one that is this old means that something is wrong. */
const BACKUP_LATE_MS = 36 * 3_600_000;

/** On the live site only: elsewhere there is nothing to lose. */
export const isBackupLate = (info: { appEnv: string; createdAt: Date; lastBackupAt: Date | null } | null, now: Date) =>
  info?.appEnv === "live" && (info.lastBackupAt ?? info.createdAt).getTime() < now.getTime() - BACKUP_LATE_MS;

/** What waits for a person. */
export async function getTasks(_: Admin, now = new Date()) {
  const db = getDb();
  const needsReview = { where: { needsReview: true } };
  const [database, refunds, unmarked, failedMessages, ...texts] = await Promise.all([
    db.databaseInfo.findUnique({ where: { id: 1 } }),
    db.payment.count({ where: { status: "REFUND_DUE" } }),
    db.booking.count({ where: { status: "CONFIRMED", endsAt: { lt: now } } }),
    db.message.count({ where: { status: "FAILED", booking: { startsAt: { gt: now } } } }),
    db.serviceTranslation.count(needsReview),
    db.stylistTranslation.count(needsReview),
    db.siteSettingsTranslation.count(needsReview),
    db.mediaTranslation.count(needsReview),
  ]);
  return { backupLate: isBackupLate(database, now), refunds, unmarked, failedMessages, texts: texts.reduce((a, b) => a + b, 0) };
}
