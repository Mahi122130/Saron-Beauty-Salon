import "server-only";
import { getDb } from "./db";
import { logError } from "./log";
import { sendDueMessages } from "./messages/send";
import { reconcilePayments } from "./payments/deposits";
import { checkRefunds } from "./payments/refunds";
import { forgetOldData } from "./privacy";

export async function releaseExpiredHolds(now = new Date()) {
  const { count } = await getDb().booking.updateMany({ where: { status: "HELD", holdExpiresAt: { lte: now } }, data: { status: "EXPIRED" } });
  return { released: count };
}

/** Payments come first, so that one made in the last second is found before its hold is released. */
const JOBS = { payments: reconcilePayments, holds: releaseExpiredHolds, refunds: checkRefunds, messages: sendDueMessages, privacy: forgetOldData };

/** Everything that has to happen without a visitor. Runs every minute; one failing part does not stop the others. */
export async function runJobs() {
  const report: Record<string, unknown> = {};
  let ok = true;
  for (const [name, job] of Object.entries(JOBS)) {
    try {
      report[name] = await job();
    } catch (error) {
      ok = false;
      report[name] = "failed";
      logError(`job.${name}`, error);
    }
  }
  return { ok, report };
}
