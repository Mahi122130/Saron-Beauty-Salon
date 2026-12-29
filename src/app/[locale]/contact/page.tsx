import { getLocale, getTranslations } from "next-intl/server";
import { ChatIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { OpeningHours, OpeningNow } from "@/components/opening";
import { StructuredData } from "@/components/structured-data";
import { mapUrl } from "@/content/home";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { getOpening, getSiteInfo } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Contact", "/contact");

export default async function ContactPage() {
  const [t, salon, common, site, opening] = await Promise.all([
    getTranslations("Contact"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getSiteInfo(await getLocale()),
    getOpening(new Date()),
  ]);
  const ways = site && [
    { icon: <PhoneIcon />, href: `tel:${site.phone}`, title: t("call"), text: displayPhone(site.phone) },
    { icon: <ChatIcon />, href: whatsappUrl(site.whatsapp), title: t("message"), text: common("whatsapp") },
    { icon: <PinIcon />, href: mapUrl(site?.position), title: t("find"), text: common("openMap") },
  ];
  return (
    <>
      <StructuredData />
      <div className="on-dark bg-deep text-white">
        <div className="page pt-10 pb-28 lg:pt-14 lg:pb-36">
          <h1 className="text-display">{t("title")}</h1>
          {site && <p className="mt-5 max-w-[34rem] text-lead text-rose">{site.address}</p>}
        </div>
      </div>
      <div className="page pb-20 lg:pb-28">
        {ways ? (
          <ul className="-mt-16 grid gap-4 md:grid-cols-3 lg:-mt-20 lg:gap-6">
            {ways.map(({ icon, href, title, text }) => (
              <li key={href}>
                <a
                  href={href}
                  className="flex h-full items-center gap-5 rounded-4xl bg-white p-5 shadow-soft ring-1 ring-rose transition-colors hover:bg-blush md:flex-col md:items-start md:p-8"
                >
                  <span className="grid size-14 shrink-0 place-items-center rounded-full bg-rose text-plum">{icon}</span>
                  <span className="min-w-0">
                    <span className="block font-serif text-item">{title}</span>
                    <span className="mt-1 block text-plum underline underline-offset-4 tabular-nums">{text}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-12">{t("missing")}</p>
        )}
        <section className="mt-16 grid gap-x-20 gap-y-8 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div>
            <h2 className="text-title">{salon("hoursTitle")}</h2>
            <OpeningNow opening={opening} className="mt-5 text-lead" />
          </div>
          <div className="rounded-4xl bg-blush px-6 py-4 sm:px-10 sm:py-7 *:*:first:border-t-0">
            <OpeningHours opening={opening} />
          </div>
        </section>
      </div>
    </>
  );
}
