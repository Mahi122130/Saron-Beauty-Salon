import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { mapUrl } from "@/content/home";
import { Link } from "@/i18n/navigation";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { getSiteInfo } from "@/server/content";
import { LanguageLinks } from "./language-switcher";
import { NavLink } from "./nav-link";
import { MENU } from "./site-header";

export async function SiteFooter() {
  const [t, site] = await Promise.all([getTranslations("Common"), getSiteInfo(await getLocale())]);
  const link = "flex min-h-11 min-w-11 items-center underline-offset-8 hover:underline";
  const heading = "mb-2 font-sans text-base font-semibold text-rose";
  return (
    <footer className="on-dark bg-deep text-white">
      <div className="page grid gap-x-8 gap-y-10 pt-16 pb-8 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1.3fr_1fr] lg:pt-20">
        <div>
          <p className="max-w-[16rem] font-serif text-item">{t("salonName")}</p>
          {site && <p className="mt-4 max-w-[18rem] text-rose">{site.address}</p>}
        </div>
        <nav aria-label={t("explore")}>
          <h2 className={heading}>{t("explore")}</h2>
          <ul>
            {MENU.map(([key, href]) => (
              <li key={key}>
                <NavLink href={href} className={link}>
                  {t(key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className={heading}>{t("contact")}</h2>
          {site && (
            <>
              <a href={`tel:${site.phone}`} className={`${link} tabular-nums`}>
                {displayPhone(site.phone)}
              </a>
              <a href={whatsappUrl(site.whatsapp)} className={link}>
                {t("whatsapp")}
              </a>
            </>
          )}
          <a href={mapUrl(site?.position)} className={link}>
            {t("openMap")}
          </a>
          <Link href="/account" className={link}>
            {t("account")}
          </Link>
        </div>
        <div>
          <h2 className={heading}>{t("language")}</h2>
          <Suspense>
            <LanguageLinks />
          </Suspense>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 border-t border-mauve pt-4 text-rose sm:col-span-full">
          <div className="py-2 text-sm">
            <p>{t("rights", { year: String(new Date().getFullYear()), name: t("salonName") })}</p>
            <p className="mt-1">{t("photoNote")}</p>
          </div>
          <div className="flex gap-x-8">
            <NavLink href="/privacy" className={link}>
              {t("privacy")}
            </NavLink>
            <NavLink href="/terms" className={link}>
              {t("terms")}
            </NavLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
