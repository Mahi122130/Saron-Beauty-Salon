import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";

export function SiteHeader() {
  const t = useTranslations("Common");
  const link = "py-2 underline-offset-8 hover:underline";
  return (
    <header className="page flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-4 lg:py-6">
      <Link href="/" className="py-1 font-serif text-xl lg:text-2xl">
        {t("salonName")}
      </Link>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-1">
        <nav aria-label={t("mainNavigation")} className="hidden items-center gap-x-7 lg:flex">
          <Link href="/#services" className={link}>
            {t("services")}
          </Link>
          <Link href="/#visit" className={link}>
            {t("hours")}
          </Link>
          <Link href="/account" className={link}>
            {t("account")}
          </Link>
        </nav>
        <Suspense>
          <LanguageSwitcher />
        </Suspense>
        <Link href="/#visit" className="btn hidden lg:inline-flex">
          {t("bookNow")}
        </Link>
      </div>
    </header>
  );
}
