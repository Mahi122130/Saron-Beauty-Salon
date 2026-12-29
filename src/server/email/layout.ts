import "server-only";
import type { AppLocale } from "@/i18n/routing";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The one look of every email, with a plain text version. */
export function layoutEmail({ locale, subject, paragraphs, details = [], link, after }: {
  locale: AppLocale;
  subject: string;
  paragraphs: string[];
  details?: [label: string, value: string][];
  link?: { text: string; url: string };
  after: string[];
}) {
  const p = (s: string) => `<p style="margin:0 0 16px">${escapeHtml(s)}</p>`;
  const rows = details.map(([label, value]) => `<tr><td style="padding:6px 16px 6px 0;color:#7d5566;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(value)}</td></tr>`);
  const table = rows.length ? `<table role="presentation" style="margin:0 0 16px;border-collapse:collapse;font:inherit">${rows.join("")}</table>` : "";
  const button = link
    ? `<p style="margin:0 0 16px"><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:14px 28px;background:#7a2e4b;color:#ffffff;font-weight:600;border-radius:999px;text-decoration:none">${escapeHtml(link.text)}</a></p>`
    : "";
  return {
    subject,
    text: [...paragraphs, details.map(([label, value]) => `${label}: ${value}`).join("\n"), link && `${link.text}: ${link.url}`, ...after].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html lang="${locale}"><body style="margin:0;padding:24px;background:#fff7f6;color:#4a1d30;font:16px/1.6 sans-serif"><div style="max-width:520px;margin:0 auto;padding:32px 24px;background:#ffffff;border:1px solid #f8dfdf;border-radius:24px">${paragraphs.map(p).join("")}${table}${button}${after.map(p).join("")}</div></body></html>`,
  };
}
