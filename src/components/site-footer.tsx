import { getLocale, getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { mapUrl } from "@/content/home";
import { Link } from "@/i18n/navigation";
import type { Colour } from "@/lib/colour";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { getActiveServices, getSiteInfo, getWeek } from "@/server/content";
import { ColourChoice } from "./colour-choice";
import { FlowerMark } from "./flowers";
import { ChatIcon, ClockIcon, PhoneIcon, PinIcon } from "./icons";
import { LanguageLinks } from "./language-switcher";
import { NavLink } from "./nav-link";
import { HoursInShort } from "./opening";
import { MENU } from "./site-header";

const LINK = "flex min-h-11 min-w-11 items-center underline-offset-8 hover:underline";

const Way = ({ icon, href, children }: { icon: ReactNode; href: string; children: ReactNode }) => (
  <li>
    <a href={href} className="group flex min-h-11 items-center gap-3 py-1">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-plum transition-colors group-hover:bg-petal group-hover:text-deep">{icon}</span>
      <span className="min-w-0 underline-offset-8 group-hover:underline">{children}</span>
    </a>
  </li>
);

export async function SiteFooter({ colour }: { colour: Colour }) {
  const locale = await getLocale();
  const [t, salon, site, services, hours] = await Promise.all([
    getTranslations("Common"),
    getTranslations("Salon"),
    getSiteInfo(locale),
    getActiveServices(locale),
    getWeek(),
  ]);
  const heading = "mb-3 text-item";
  return (
    <footer className="on-dark bg-deep text-white">
      <div className="page grid grid-cols-2 gap-x-6 gap-y-10 pt-14 pb-8 sm:gap-x-10 lg:grid-cols-[1.35fr_0.75fr_1fr_1.45fr] lg:pt-16">
        <div className="max-lg:col-span-full">
          <Link href="/" className="flex w-fit items-center gap-3 font-serif text-title">
            <FlowerMark className="size-16 shrink-0" />
            <span className="max-w-[12rem]">{t("salonName")}</span>
          </Link>
          <Suspense>
            <LanguageLinks className="mt-6 flex flex-wrap gap-2" linkClassName="rounded-full border border-mauve px-4 hover:bg-plum aria-[current]:border-petal" />
          </Suspense>
          <p className="mt-6 text-rose">{t("colour")}</p>
          <ColourChoice chosen={colour} className="-ml-1.5" />
        </div>
        <nav aria-label={t("explore")}>
          <h2 className={heading}>{t("explore")}</h2>
          <ul>
            {[...MENU, ["account", "/account"] as const].map(([key, href]) => (
              <li key={key}>
                <NavLink href={href} className={LINK}>
                  {t(key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {services.length > 0 && (
          <nav aria-label={t("services")}>
            <h2 className={heading}>{t("services")}</h2>
            <ul>
              {services.slice(0, 6).map(({ slug, name }) => (
                <li key={slug}>
                  <Link href={`/book?service=${slug}`} prefetch={false} className={LINK}>
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="max-lg:col-span-full">
          <h2 className={heading}>{t("contact")}</h2>
          <ul className="grid gap-1.5">
            <Way icon={<PinIcon />} href={mapUrl(site?.position)}>
              {site?.address ?? t("openMap")}
            </Way>
            {site && (
              <>
                <Way icon={<PhoneIcon />} href={`tel:${site.phone}`}>
                  <span className="tabular-nums">{displayPhone(site.phone)}</span>
                </Way>
                <Way icon={<ChatIcon />} href={whatsappUrl(site.whatsapp)}>
                  {t("whatsapp")}
                </Way>
              </>
            )}
            {hours.length > 0 && (
              <li className="flex items-start gap-3 py-1">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-plum">
                  <ClockIcon />
                </span>
                <div className="min-w-0 pt-1.5">
                  <h3 className="sr-only">{salon("hoursTitle")}</h3>
                  <HoursInShort hours={hours} />
                </div>
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 border-t border-mauve pt-4 text-rose col-span-full">
          <p className="py-2 text-sm">{t("rights", { year: String(new Date().getFullYear()), name: t("salonName") })}</p>
          <div className="flex gap-x-8">
            <NavLink href="/privacy" className={LINK}>
              {t("privacy")}
            </NavLink>
            <NavLink href="/terms" className={LINK}>
              {t("terms")}
            </NavLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
