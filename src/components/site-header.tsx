import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { LanguageLinks, LanguageSwitcher } from "./language-switcher";
import { MobileMenu } from "./mobile-menu";

/** The sections of Home. Each becomes its own page later in Phase 2. */
export const MENU = [
  ["services", "/#services"],
  ["gallery", "/#gallery"],
  ["stylists", "/#stylists"],
  ["about", "/#about"],
  ["visit", "/#visit"],
] as const;

export function SiteHeader() {
  const t = useTranslations("Common");
  return (
    <header className="relative z-20 bg-white">
      <div className="page flex items-center justify-between gap-x-3 py-3 lg:gap-x-8 lg:py-5">
        <Link href="/" className="min-w-0 py-2.5 font-serif text-xl leading-snug xl:text-2xl">
          {t("salonName")}
        </Link>
        <nav aria-label={t("mainNavigation")} className="hidden shrink-0 items-center gap-x-7 xl:flex">
          {MENU.map(([key, href]) => (
            <Link key={key} href={href} className="flex min-h-11 min-w-11 items-center justify-center underline-offset-8 hover:text-plum hover:underline">
              {t(key)}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 lg:gap-4">
          <Suspense>
            <LanguageSwitcher />
          </Suspense>
          <Link href="/#visit" className="btn hidden lg:inline-flex">
            {t("bookNow")}
          </Link>
          <MobileMenu>
            <nav aria-label={t("mainNavigation")} className="my-auto grid py-8">
              {MENU.map(([key, href]) => (
                <Link key={key} href={href} className="py-3 font-serif text-title">
                  {t(key)}
                </Link>
              ))}
            </nav>
            <Link href="/#visit" className="btn">
              {t("bookNow")}
            </Link>
            <div className="mt-6 flex flex-wrap justify-between gap-x-6 border-t border-rose pt-4">
              <Suspense>
                <LanguageLinks className="flex flex-wrap gap-x-5" />
              </Suspense>
              <Link href="/account" className="flex min-h-11 items-center underline-offset-8 hover:underline">
                {t("account")}
              </Link>
            </div>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
