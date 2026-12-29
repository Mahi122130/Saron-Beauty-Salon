import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { addisNow } from "@/lib/opening";
import { dateText, timeText } from "@/lib/time-text";
import { visitsDigest, type AffectedVisit } from "../../booking/affected";
import type { FormState } from "../../forms";
import { logError } from "../../log";

/** Names in the address that a page turns into a message. See Admin.notice in messages/*.json. */
export const NOTICES = [
  "added", "saved", "booked", "cancelled", "moved", "outcome", "newLink", "paymentRecorded", "paymentRemoved", "refundAsked", "refundRecorded", "refundRefused",
  "refundUnconfirmed", "merged", "erased", "eraseRefused", "removed", "accountCreated", "accountRemoved", "taken", "notPossible",
] as const;
export type Notice = (typeof NOTICES)[number];

export async function goTo(path: string, notice: Notice): Promise<never> {
  const [page, hash] = path.split("#");
  return redirect({ href: `${page}${page!.includes("?") ? "&" : "?"}notice=${notice}${hash ? `#${hash}` : ""}`, locale: await getLocale() });
}

export async function affectedState(visits: readonly AffectedVisit[]): Promise<FormState> {
  const [locale, salon] = [(await getLocale()) as AppLocale, await getTranslations("Salon")];
  const text = (v: AffectedVisit) =>
    [`${dateText(locale, v.startsAt, salon)}, ${timeText(locale, addisNow(v.startsAt).minutes, salon)}`, v.contactName, (v.serviceNames as Record<string, string>)[locale]].join(" · ");
  return { affected: { digest: visitsDigest(visits), visits: visits.map((v) => ({ id: v.id, text: text(v) })) } };
}

/** The answer to a form when a change went wrong in a way nobody planned for. */
export async function guarded(event: string, work: () => Promise<FormState>): Promise<FormState> {
  try {
    return await work();
  } catch (error) {
    logError(event, error);
    return { error: "unexpected" };
  }
}
