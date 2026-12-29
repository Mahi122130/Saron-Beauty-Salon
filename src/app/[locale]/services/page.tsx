import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BookingBand } from "@/components/booking-band";
import { ContactButtons } from "@/components/contact-buttons";
import { ArrowIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { ServicePhoto } from "@/components/stored-photo";
import { StructuredData } from "@/components/structured-data";
import { Link } from "@/i18n/navigation";
import { getActiveServices } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Services", "/services");

export default async function ServicesPage() {
  const [t, salon, common, format, services] = await Promise.all([
    getTranslations("Services"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getFormatter(),
    getActiveServices(await getLocale()),
  ]);
  return (
    <>
      <StructuredData />
      <section className="relative -mt-7 overflow-hidden bg-rose pt-7">
        <div className="relative h-72 sm:h-96 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[58%]">
          <Photo name="profile" priority sizes="(min-width: 64rem) 58vw, 100vw" className="object-[45%_35%]" />
          <div aria-hidden className="absolute inset-0 bg-linear-to-t from-rose to-transparent to-45% lg:bg-linear-to-r" />
        </div>
        <div className="page relative pt-4 pb-36 lg:flex lg:min-h-[36rem] lg:items-center lg:pt-16 lg:pb-52">
          <div className="max-w-[30rem]">
            <h1 className="text-display">{t("title")}</h1>
            <p className="mt-5 text-lead">{t("intro")}</p>
            <Link href="/book" className="btn mt-8">
              {common("bookNow")}
            </Link>
          </div>
        </div>
      </section>

      <div className="page relative -mt-24 pb-14 lg:-mt-36 lg:pb-20">
        {services.length === 0 && <p className="rounded-4xl bg-white p-8 shadow-soft">{salon("noServices")}</p>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {services.map((s, i) => (
            <article key={s.id} id={s.slug} className="group relative flex scroll-mt-8 flex-col rounded-4xl bg-white p-3 shadow-soft">
              <div className="frame aspect-5/4 rounded-3xl sm:aspect-square">
                <ServicePhoto service={s} priority={i === 0} sizes="(min-width: 76rem) 22rem, (min-width: 40rem) 46vw, 92vw" className="object-[50%_25%]" />
              </div>
              <div className="flex flex-1 flex-col px-3 pt-5 pb-3">
                <h2 className="text-item">{s.name}</h2>
                <p className="mt-2 mb-5 text-mauve">{s.description}</p>
                <dl className="mt-auto flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-rose pt-4 tabular-nums">
                  <div>
                    <dt className="text-sm text-mauve">{salon("priceLabel")}</dt>
                    <dd className="font-semibold text-plum">{salon("price", { amount: format.number(s.priceSantim / 100) })}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-mauve">{salon("timeLabel")}</dt>
                    <dd className="font-semibold">{salon("duration", { minutes: String(s.durationMin) })}</dd>
                  </div>
                </dl>
                {/* The link covers the whole card. */}
                <Link
                  href={`/book?service=${s.slug}`}
                  aria-label={`${t("book")}: ${s.name}`}
                  className="mt-4 flex min-h-12 items-center justify-between gap-3 rounded-full bg-blush py-1.5 pr-1.5 pl-5 font-semibold text-plum transition-colors group-hover:bg-rose after:absolute after:inset-0 after:rounded-4xl"
                >
                  {t("book")}
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-plum text-white">
                    <ArrowIcon />
                  </span>
                </Link>
              </div>
            </article>
          ))}
        </div>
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
      <BookingBand />
    </>
  );
}
