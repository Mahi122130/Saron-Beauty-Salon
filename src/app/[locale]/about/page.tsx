import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCall } from "@/components/closing-call";
import { Photo } from "@/components/photo";
import { StructuredData } from "@/components/structured-data";
import { Link } from "@/i18n/navigation";
import { getSiteInfo } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("About", "/about");

export default async function AboutPage() {
  const [t, salon, common, site] = await Promise.all([
    getTranslations("About"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getSiteInfo(await getLocale()),
  ]);
  const points = [
    [t("point1Title"), t("point1Body")],
    [t("point2Title"), t("point2Body")],
    [t("point3Title"), t("point3Body")],
  ];
  return (
    <>
      <StructuredData />
      <div className="page pt-4 lg:pt-8">
        <div className="frame aspect-5/4 rounded-4xl sm:aspect-2/1 lg:aspect-[2.4/1]">
          <Photo name="brush" priority sizes="(min-width: 96rem) 85rem, 94vw" className="object-[40%_50%]" />
        </div>
        <div className="relative mx-3 -mt-16 rounded-4xl bg-white p-6 shadow-soft sm:p-10 lg:mx-auto lg:-mt-32 lg:max-w-[60rem] lg:p-16">
          <h1 className="text-display">{t("title")}</h1>
          {site && <p className="mt-6 max-w-[40rem] text-lead">{site.aboutText}</p>}
          <Link href="/contact" className="btn btn-line mt-8">
            {common("visit")}
          </Link>
        </div>
        <p className="mt-6 text-sm text-mauve lg:mx-auto lg:max-w-[60rem]">{salon("stockShort")}</p>
      </div>
      <section className="page section grid gap-x-20 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <h2 className="text-title">{t("planTitle")}</h2>
        <dl>
          {points.map(([title, body]) => (
            <div key={title} className="grid gap-x-10 gap-y-2 border-t border-rose py-7 first:border-t-0 first:pt-0 sm:grid-cols-2 lg:first:pt-2">
              <dt className="font-serif text-item">{title}</dt>
              <dd className="text-mauve">{body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <ClosingCall />
    </>
  );
}
