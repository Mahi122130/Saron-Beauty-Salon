import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { mapUrl } from "@/content/home";
import { Link } from "@/i18n/navigation";
import { displayPhone } from "@/lib/phone";
import { getOpening, getSiteInfo } from "@/server/content";
import { FlowerMark } from "./flowers";
import { ArrowIcon, PhoneIcon, PinIcon } from "./icons";
import { OpeningNow } from "./opening";
import { Photo } from "./photo";
import { RefreshAt } from "./refresh-at";

const Row = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <li className="flex items-center gap-4">
    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-rose text-plum">{icon}</span>
    <div className="min-w-0">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  </li>
);

/** The end of a public page, joined to the footer: "Book now" beside a photo, and how to reach the salon. */
export async function BookingBand() {
  const [locale, now] = [await getLocale(), new Date()];
  const [t, common, contact, site, opening] = await Promise.all([
    getTranslations("Salon"),
    getTranslations("Common"),
    getTranslations("Contact"),
    getSiteInfo(locale),
    getOpening(now),
  ]);
  const link = "inline-flex min-h-8 items-center text-plum underline underline-offset-4 hover:decoration-2";
  return (
    <section className="on-dark relative overflow-clip bg-plum text-white">
      <RefreshAt at={opening.nextChange.getTime()} waitMs={opening.nextChange.getTime() - now.getTime()} />
      <div className="relative aspect-3/2 mask-b-from-55% sm:aspect-auto sm:h-80 xl:absolute xl:inset-y-0 xl:left-[27%] xl:h-auto xl:w-[48%] xl:mask-[radial-gradient(48%_80%_at_48%_40%,#000_58%,transparent)]">
        <Photo name="curls" sizes="(min-width: 80rem) 50vw, 100vw" className="object-[50%_38%]" />
      </div>
      <div className="page relative grid items-center gap-x-10 gap-y-9 pt-2 pb-12 md:grid-cols-[1fr_23rem] xl:min-h-[24rem] xl:py-12">
        <div className="max-w-[25rem]">
          <h2 className="max-w-[17rem] text-title">{t("ctaTitle")}</h2>
          <p className="mt-4 max-w-[18.5rem] text-lead">{t("ctaBody")}</p>
          <Link href="/book" className="btn group mt-7 bg-petal">
            {common("bookNow")}
            <span className="transition-transform group-hover:translate-x-1">
              <ArrowIcon />
            </span>
          </Link>
        </div>
        {site && (
          <div className="relative rounded-4xl bg-white p-6 text-deep sm:p-7">
            <FlowerMark className="absolute -top-7 -right-3 size-20" />
            <OpeningNow opening={opening} className="pr-12" />
            <ul className="mt-5 grid gap-4 border-t border-rose pt-5">
              <Row icon={<PinIcon />} title={site.address}>
                <a href={mapUrl(site.position)} className={link}>
                  {common("openMap")}
                </a>
              </Row>
              <Row icon={<PhoneIcon />} title={contact("call")}>
                <a href={`tel:${site.phone}`} className={`${link} tabular-nums`}>
                  {displayPhone(site.phone)}
                </a>
              </Row>
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
