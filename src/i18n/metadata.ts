import type { Metadata } from "next";
import { getPathname } from "./navigation";
import { routing, type AppLocale } from "./routing";

/** Canonical and hreflang links for a public page. */
export function localeAlternates(locale: AppLocale, href: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) languages[l] = getPathname({ locale: l, href });
  languages["x-default"] = getPathname({ locale: routing.defaultLocale, href });
  return { canonical: getPathname({ locale, href }), languages };
}
