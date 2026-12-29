import "server-only";
import { createTranslator } from "next-intl";
import { loadMessages } from "@/i18n/messages";
import { routing, type AppLocale } from "@/i18n/routing";
import { logError } from "../log";
import { getEmailAdapter } from "./adapter";
import { layoutEmail } from "./layout";

export type AuthEmailKind = "verify" | "reset" | "existing";

export async function buildAuthEmail(kind: AuthEmailKind, locale: AppLocale, name: string, url: string) {
  const t = createTranslator({ locale, messages: await loadMessages(locale), namespace: "Emails" });
  return layoutEmail({
    locale,
    subject: t(`${kind}.subject`),
    paragraphs: [t("greeting", { name }), t(`${kind}.body`)],
    link: { text: t(`${kind}.action`), url },
    after: [t(`${kind}.note`), t("signature")],
  });
}

/**
 * Sent straight away and never queued, so that no token is written to the database. Not awaited by
 * callers: the response time must not show whether an address has an account.
 */
export function sendAuthEmail(
  kind: AuthEmailKind,
  user: { email: string; name: string; locale?: string | null },
  url: string,
) {
  const locale = routing.locales.find((l) => l === user.locale) ?? routing.defaultLocale;
  void buildAuthEmail(kind, locale, user.name, url)
    .then((email) => getEmailAdapter().send({ to: user.email, ...email }))
    .catch((error) => logError(`email.${kind}.failed`, error));
}
