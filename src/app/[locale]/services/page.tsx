import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/contact-buttons";
import { Photo } from "@/components/photo";
import { StructuredData } from "@/components/structured-data";
import { servicePhotos } from "@/content/home";
import { Link } from "@/i18n/navigation";
import { getActiveServices } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Services", "/services");

export default async function ServicesPage() {
  const [t, salon, format, services] = await Promise.all([
    getTranslations("Services"),
    getTranslations("Salon"),
    getFormatter(),
    getActiveServices(await getLocale()),
  ]);
  return (
    <>
      <StructuredData />
      <div className="bg-blush">
        <div className="page grid gap-x-16 gap-y-6 pt-10 pb-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-end lg:pt-14 lg:pb-12">
          <h1 className="text-display">{t("title")}</h1>
          <p className="max-w-[34rem] text-lead text-mauve">{t("intro")}</p>
          {services.length > 0 && (
            <nav aria-label={t("jump")} className="flex flex-wrap gap-2 lg:col-span-2 lg:mt-4">
              {services.map((s) => (
                <a key={s.id} href={`#${s.slug}`} className="flex min-h-11 items-center rounded-full bg-white px-5 py-2 hover:bg-rose">
                  {s.name}
                </a>
              ))}
            </nav>
          )}
        </div>
      </div>

      <div className="page section">
        {services.length === 0 && <p>{salon("noServices")}</p>}
        <div className="grid gap-16 lg:gap-16">
          {services.map((s, i) => {
            const photo = servicePhotos[s.slug];
            return (
              <article key={s.id} id={s.slug} className="group grid scroll-mt-8 items-center gap-x-16 gap-y-6 md:grid-cols-2 xl:gap-x-24">
                <div className={`frame fade aspect-3/2 rounded-4xl ${i % 2 ? "md:order-2" : ""}`}>
                  {photo && (
                    <Photo name={photo} priority={i === 0} sizes="(min-width: 76rem) 36rem, (min-width: 48rem) 46vw, 92vw" className="object-[50%_25%]" />
                  )}
                </div>
                <div>
                  <h2 className="text-title">{s.name}</h2>
                  <p className="mt-3 max-w-[32rem] text-lead text-mauve">{s.description}</p>
                  <dl className="mt-6 flex flex-wrap gap-x-12 gap-y-4 tabular-nums">
                    <div>
                      <dt className="text-sm text-mauve">{salon("priceLabel")}</dt>
                      <dd className="font-serif text-item text-plum">{salon("price", { amount: format.number(s.priceSantim / 100) })}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-mauve">{salon("timeLabel")}</dt>
                      <dd className="font-serif text-item">{salon("duration", { minutes: String(s.durationMin) })}</dd>
                    </div>
                  </dl>
                  <Link href={`/book?service=${s.slug}`} aria-label={`${t("book")}: ${s.name}`} className="btn btn-line mt-7">
                    {t("book")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-12 text-sm text-mauve">{salon("stockShort")}</p>
      </div>

      <section className="bg-rose">
        <div className="page grid gap-x-16 gap-y-8 py-16 lg:grid-cols-2 lg:items-center lg:py-16">
          <div>
            <h2 className="text-title">{t("helpTitle")}</h2>
            <p className="mt-4 max-w-[34rem] text-lead">{t("helpBody")}</p>
          </div>
          <ContactButtons className="lg:justify-end" />
        </div>
      </section>
    </>
  );
}
