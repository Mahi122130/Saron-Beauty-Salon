"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

// Each language is written in its own name, so people can find theirs from any page.
const NAMES: Record<AppLocale, string> = { en: "English", am: "አማርኛ", om: "Afaan Oromoo" };

export function LanguageSwitcher() {
  const t = useTranslations("Common");
  const current = useLocale();
  const pathname = usePathname();
  const query = Object.fromEntries(useSearchParams());
  return (
    <ul aria-label={t("language")} className="-mx-1 flex flex-wrap gap-x-3">
      {routing.locales.map((locale) => (
        <li key={locale}>
          <Link
            href={{ pathname, query }}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            aria-current={locale === current ? "true" : undefined}
            className="inline-block border-b-2 border-transparent px-1 py-2 hover:border-sand aria-[current]:border-bronze aria-[current]:font-semibold"
          >
            {NAMES[locale]}
          </Link>
        </li>
      ))}
    </ul>
  );
}
