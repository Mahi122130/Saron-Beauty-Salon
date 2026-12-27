import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { localeAlternates } from "@/i18n/metadata";
import { getActiveServices, getSiteInfo } from "@/server/content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Home");
  return {
    title: { absolute: t("metaTitle") },
    description: t("metaDescription"),
    alternates: localeAlternates(await getLocale(), "/"),
  };
}

export default async function HomePage() {
  const locale = await getLocale();
  const [t, common, format, site, services] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Common"),
    getFormatter(),
    getSiteInfo(locale),
    getActiveServices(locale),
  ]);
  return (
    <>
      <h1 className="text-4xl sm:text-6xl">{common("salonName")}</h1>
      {site && (
        <>
          <p className="mt-4 text-lg text-cocoa">{site.address}</p>
          <a href={`tel:${site.phone}`} className="btn mt-8">
            {t("call", { phone: site.phone })}
          </a>
        </>
      )}
      <h2 className="mt-16 text-3xl">{t("services")}</h2>
      {services.length === 0 ? (
        <p className="mt-4">{t("noServices")}</p>
      ) : (
        <ul className="mt-6 divide-y divide-sand border-y border-sand">
          {services.map((s) => (
            <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-5">
              <div className="min-w-0 flex-1 basis-64">
                <h3 className="text-lg font-semibold">{s.name}</h3>
                <p className="text-cocoa">{s.description}</p>
              </div>
              <p>
                <span className="font-semibold">{t("price", { amount: format.number(s.priceSantim / 100) })}</span>
                <span className="ml-4 text-cocoa">{t("duration", { minutes: String(s.durationMin) })}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
