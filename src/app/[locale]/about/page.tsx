import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCall } from "@/components/closing-call";
import { ChatIcon, ClockIcon, TagIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { StructuredData } from "@/components/structured-data";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getActiveServices, getOpening, getSiteInfo } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("About", "/about");

export default async function AboutPage() {
  const locale = await getLocale();
  const [t, salon, common, site, services, opening] = await Promise.all([
    getTranslations("About"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getSiteInfo(locale),
    getActiveServices(locale),
    getOpening(new Date()),
  ]);
  // Counted from what the salon has entered, never claims.
  const facts = [
    [services.length, t("factServices")],
    [opening.hours.length, t("factDays")],
    [routing.locales.length, t("factLanguages")],
  ] as const;
  const points = [
    { icon: <TagIcon />, title: t("point1Title"), body: t("point1Body") },
    { icon: <ClockIcon />, title: t("point2Title"), body: t("point2Body") },
    { icon: <ChatIcon />, title: t("point3Title"), body: t("point3Body") },
  ];
  return (
    <>
      <StructuredData />
      <section className="-mt-7 overflow-hidden bg-rose pt-7">
        <div className="page grid items-center gap-x-16 gap-y-12 py-12 md:grid-cols-2 lg:py-16">
          <div>
            <h1 className="text-display">{t("title")}</h1>
            {site && <p className="mt-6 max-w-[34rem] text-lead">{site.aboutText}</p>}
            <div className="mt-8 flex flex-wrap gap-3 max-sm:*:grow">
              <Link href="/book" className="btn">
                {common("bookNow")}
              </Link>
              <Link href="/contact" className="btn btn-line">
                {common("visit")}
              </Link>
            </div>
          </div>
          <div>
            <div className="relative mx-auto w-full max-w-[30rem] pb-10 pl-[22%]">
              <div className="frame arch">
                <Photo name="pin" priority sizes="(min-width: 48rem) 24rem, 72vw" className="object-[62%_50%]" />
              </div>
              <div className="absolute bottom-0 left-0 w-[44%] rounded-b-[2.25rem] rounded-t-full bg-rose p-2">
                <div className="frame arch">
                  <Photo name="brush" sizes="(min-width: 48rem) 13rem, 40vw" className="object-[45%_50%]" />
                </div>
              </div>
            </div>
            <p className="mt-4 text-center text-sm">{salon("stockShort")}</p>
          </div>
        </div>
      </section>

      <section className="on-dark bg-deep text-white">
        <dl className="page grid py-6 sm:grid-cols-3 sm:py-12">
          {facts.map(([count, label]) => (
            <div key={label} className="flex flex-row-reverse items-center justify-end gap-5 py-4 sm:flex-col-reverse sm:justify-start sm:gap-2 sm:border-l sm:border-plum sm:px-4 sm:py-0 sm:text-center sm:first:border-l-0">
              <dt className="text-rose">{label}</dt>
              <dd className="min-w-12 font-serif text-display">{count}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="page section">
        <h2 className="text-title">{t("planTitle")}</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3 lg:mt-10 lg:gap-6">
          {points.map(({ icon, title, body }) => (
            <li key={title} className="rounded-4xl bg-blush p-7 lg:p-9">
              <span className="grid size-14 place-items-center rounded-full bg-rose text-plum">{icon}</span>
              <h3 className="mt-6 text-item">{title}</h3>
              <p className="mt-3 text-mauve">{body}</p>
            </li>
          ))}
        </ul>
      </section>
      <ClosingCall />
    </>
  );
}
