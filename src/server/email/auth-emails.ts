import "server-only";
import { createTranslator } from "next-intl";
import { loadMessages } from "@/i18n/messages";
import { routing, type AppLocale } from "@/i18n/routing";
import { logError } from "../log";
import { getEmailAdapter } from "./adapter";

export type AuthEmailKind = "verify" | "reset" | "existing";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function buildAuthEmail(kind: AuthEmailKind, locale: AppLocale, name: string, url: string) {
  const t = createTranslator({ locale, messages: await loadMessages(locale), namespace: "Emails" });
  const greeting = t("greeting", { name });
  const [subject, body, action, note] = [t(`${kind}.subject`), t(`${kind}.body`), t(`${kind}.action`), t(`${kind}.note`)];
  const p = (s: string) => `<p style="margin:0 0 16px">${escapeHtml(s)}</p>`;
  return {
    subject,
    text: [greeting, body, `${action}: ${url}`, note, t("signature")].join("\n\n"),
    html: `<!doctype html><html lang="${locale}"><body style="margin:0;padding:24px;background:#fff7f6;color:#4a1d30;font:16px/1.6 sans-serif"><div style="max-width:520px;margin:0 auto;padding:32px 24px;background:#ffffff;border:1px solid #f8dfdf;border-radius:24px">${p(greeting)}${p(body)}<p style="margin:0 0 16px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;background:#7a2e4b;color:#ffffff;font-weight:600;border-radius:999px;text-decoration:none">${escapeHtml(action)}</a></p>${p(note)}${p(t("signature"))}</div></body></html>`,
  };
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
