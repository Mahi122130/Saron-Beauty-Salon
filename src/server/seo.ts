import "server-only";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { localeAlternates } from "@/i18n/metadata";

export const PUBLIC_PATHS = ["/", "/services", "/stylists", "/gallery", "/about", "/contact", "/book", "/privacy", "/terms"] as const;
type PageName = "Services" | "Stylists" | "Gallery" | "About" | "Contact" | "Book" | "Privacy" | "Terms";

export async function pageMetadata(page: PageName, path: (typeof PUBLIC_PATHS)[number]): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations(page)]);
  const [title, description] = [t("metaTitle"), t("metaDescription")];
  return { title, description, alternates: localeAlternates(locale, path), openGraph: { title, description, type: "website" } };
}
