"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { Dropdown } from "./dropdown";
import { ChevronIcon } from "./icons";

// Each language is written in its own name, so people can find theirs from any page.
const NAMES: Record<AppLocale, string> = { en: "English", am: "አማርኛ", om: "Afaan Oromoo" };
const SHORT: Record<AppLocale, string> = { en: "En", am: "አማ", om: "Om" };

export function LanguageLinks({ className = "", linkClassName = "" }: { className?: string; linkClassName?: string }) {
  const t = useTranslations("Common");
  const current = useLocale();
  const pathname = usePathname();
  const query = Object.fromEntries(useSearchParams());
  return (
    <ul aria-label={t("language")} className={className}>
      {routing.locales.map((locale) => (
        <li key={locale}>
          <Link
            href={{ pathname, query }}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            aria-current={locale === current ? "true" : undefined}
            className={`flex min-h-11 items-center underline-offset-8 hover:underline aria-[current]:font-semibold aria-[current]:underline ${linkClassName}`}
          >
            {NAMES[locale]}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A small button that opens the list of languages. */
export function LanguageSwitcher() {
  const t = useTranslations("Common");
  const current = useLocale();
  return (
    <Dropdown
      label={`${NAMES[current]}. ${t("language")}`}
      button={
        <>
          {SHORT[current]}
          <ChevronIcon />
        </>
      }
    >
      <LanguageLinks linkClassName="px-4" />
    </Dropdown>
  );
}
