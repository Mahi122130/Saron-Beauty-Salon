"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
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
  const details = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (details.current) details.current.open = false;
  };
  return (
    <details
      ref={details}
      className="relative"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        close();
        details.current?.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-label={`${NAMES[current]}. ${t("language")}`}
        className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center gap-1 rounded-full px-3 font-semibold hover:bg-rose [&::-webkit-details-marker]:hidden"
      >
        {SHORT[current]}
        <ChevronIcon />
      </summary>
      <LanguageLinks
        className="absolute top-full right-0 z-20 mt-2 w-max rounded-3xl bg-white p-3 shadow-soft ring-1 ring-rose"
        linkClassName="px-4"
      />
    </details>
  );
}
