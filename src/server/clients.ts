import "server-only";
import type { AppLocale } from "@/i18n/routing";
import { manageToken } from "./booking/link";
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

/** The visits of a signed-in client, with the private link for each: they already belong to this account. */
export async function getOwnVisits(user: { id: string }, now = new Date()) {
  const visits = await getDb().booking.findMany({
    where: { client: { userId: user.id }, status: { not: "EXPIRED" } },
    orderBy: { startsAt: "desc" },
    take: 50,
    select: { id: true, manageTokenVersion: true, startsAt: true, endsAt: true, status: true, holdExpiresAt: true, serviceNames: true },
  });
  const lapsed = (v: (typeof visits)[number]) => v.status === "HELD" && v.holdExpiresAt! <= now;
  const coming = (v: Pick<(typeof visits)[number], "endsAt" | "status">) => v.endsAt > now && (v.status === "CONFIRMED" || v.status === "HELD");
  const shown = visits.filter((v) => !lapsed(v)).map(({ manageTokenVersion, ...v }) => ({ ...v, token: manageToken({ id: v.id, manageTokenVersion }) }));
  return { coming: shown.filter(coming).reverse(), past: shown.filter((v) => !coming(v)) };
}
