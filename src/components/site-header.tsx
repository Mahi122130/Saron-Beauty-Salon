import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import type { Colour } from "@/lib/colour";
import { ColourChoice, ColourSwitcher } from "./colour-choice";
import { LanguageLinks, LanguageSwitcher } from "./language-switcher";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";

export const MENU = [
  ["services", "/services"],
  ["gallery", "/gallery"],
  ["stylists", "/stylists"],
  ["about", "/about"],
  ["contact", "/contact"],
] as const;

export function SiteHeader({ colour }: { colour: Colour }) {
  const t = useTranslations("Common");
  const menuLink = ([key, href]: (typeof MENU)[number]) => (
    <NavLink key={key} href={href} className="flex min-h-11 min-w-11 items-center justify-center hover:text-plum">
      {t(key)}
    </NavLink>
  );
  return (
    <header className="relative z-20 rounded-b-[1.75rem] bg-petal">
      <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-x-3 px-5 py-3 sm:px-10 lg:gap-x-6">
        <nav aria-label={t("mainNavigation")} className="hidden min-w-max flex-1 basis-0 items-center gap-x-5 nav:flex 2xl:gap-x-7">
          {MENU.slice(0, 3).map(menuLink)}
        </nav>
        <Link href="/" className="min-w-0 py-2.5 font-serif text-xl leading-snug nav:text-center 2xl:text-2xl">
          {t("salonName")}
        </Link>
        <div className="flex shrink-0 items-center justify-end gap-1 lg:gap-4 nav:min-w-max nav:gap-2 nav:flex-1 nav:basis-0">
          <nav aria-label={t("visit")} className="hidden items-center gap-x-5 nav:flex 2xl:gap-x-7">
            {MENU.slice(3).map(menuLink)}
          </nav>
          <ColourSwitcher chosen={colour} className="hidden nav:block" />
          <Suspense>
            <LanguageSwitcher />
          </Suspense>
          <Link href="/book" className="btn hidden bg-deep hover:bg-plum lg:inline-flex">
            {t("bookNow")}
          </Link>
          <MobileMenu>
            <nav aria-label={t("mainNavigation")} className="my-auto grid py-8">
              {MENU.map(([key, href]) => (
                <NavLink key={key} href={href} className="py-2.5 font-serif text-item decoration-1">
                  {t(key)}
                </NavLink>
              ))}
            </nav>
            <Link href="/book" className="btn sm:self-start">
              {t("bookNow")}
            </Link>
            <div className="mt-6 flex flex-wrap justify-between gap-x-6 border-t border-rose pt-4">
              <Suspense>
                <LanguageLinks className="flex flex-wrap gap-x-5" />
              </Suspense>
              <ColourChoice chosen={colour} />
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
