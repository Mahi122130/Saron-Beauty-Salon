import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BookingCard } from "@/components/booking/booking-card";
import { ContactButtons } from "@/components/contact-buttons";
import { PinIcon } from "@/components/icons";
import { OpeningHours, OpeningNow } from "@/components/opening";
import { Photo } from "@/components/photo";
import { StructuredData } from "@/components/structured-data";
import { Portrait, ServicePhoto, usesStock } from "@/components/stored-photo";
import { mapUrl, popularServices } from "@/content/home";
import type { PhotoName } from "@/content/photos";
import { localeAlternates } from "@/i18n/metadata";
import { Link } from "@/i18n/navigation";
import { getActiveServices, getActiveStylists, getOpening, getSiteInfo } from "@/server/content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Home");
  return {
    title: { absolute: t("metaTitle") },
    description: t("metaDescription"),
    alternates: localeAlternates(await getLocale(), "/"),
  };
}

const GALLERY: { name: PhotoName; className: string; position: string; sizes: string }[] = [
  { name: "smile", className: "aspect-4/5 lg:col-span-4 lg:row-span-2 lg:aspect-auto", position: "object-[50%_100%]", sizes: "(min-width: 64rem) 30vw, 50vw" },
  { name: "beads", className: "aspect-4/5 lg:col-span-3 lg:aspect-square", position: "object-[50%_40%]", sizes: "(min-width: 64rem) 24vw, 50vw" },
  { name: "profile", className: "col-span-2 aspect-3/2 lg:col-span-5 lg:aspect-auto", position: "object-[50%_40%]", sizes: "(min-width: 64rem) 38vw, 100vw" },
  { name: "twists", className: "aspect-4/5 lg:col-span-5 lg:aspect-auto", position: "object-[50%_30%]", sizes: "(min-width: 64rem) 38vw, 50vw" },
  { name: "pin", className: "aspect-4/5 lg:col-span-3 lg:aspect-square", position: "object-[62%_50%]", sizes: "(min-width: 64rem) 36vw, 90vw" },
];

export default async function HomePage() {
  const locale = await getLocale();
  const [t, salon, common, format, site, services, stylists, opening] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getFormatter(),
    getSiteInfo(locale),
    getActiveServices(locale),
    getActiveStylists(locale),
    getOpening(new Date()),
  ]);

  const usual = services.filter((s) => popularServices.includes(s.slug));
  const popular = usual.length > 0 ? usual : services.slice(0, 4);
  const steps = [
    [t("step1Title"), t("step1Body")],
    [t("step2Title"), t("step2Body")],
    [t("step3Title"), t("step3Body")],
  ];

  const serviceCard = (s: (typeof services)[number]) => (
    <li key={s.id} className="group flex flex-col rounded-4xl bg-blush p-3">
      <div className="frame fade aspect-5/4 rounded-3xl sm:aspect-square">
        <ServicePhoto service={s} sizes="(min-width: 64rem) 18rem, (min-width: 40rem) 45vw, 90vw" className="object-[50%_25%]" />
      </div>
      <div className="flex flex-1 flex-col px-3 pt-5 pb-3">
        <h3 className="text-item">{s.name}</h3>
        <p className="mt-2 mb-5 text-mauve">{s.description}</p>
        <p className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 border-t border-rose pt-4 tabular-nums">
          <span className="text-lead font-semibold text-plum">{salon("price", { amount: format.number(s.priceSantim / 100) })}</span>
          <span className="text-mauve">{salon("duration", { minutes: String(s.durationMin) })}</span>
        </p>
      </div>
    </li>
  );

  return (
    <>
      <StructuredData />
      <section id="hero" className="overflow-hidden bg-blush">
        <div className="page grid items-center gap-x-16 gap-y-10 pt-10 pb-12 md:grid-cols-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-14 lg:pb-16">
          <div>
            <h1 className="text-display">{t("title")}</h1>
            <p className="mt-5 max-w-[32rem] text-lead text-mauve lg:mt-7">{t("intro")}</p>
            <div className="mt-7 flex flex-wrap gap-3 max-sm:*:grow lg:mt-10">
              <Link href="/book" className="btn">
                {common("bookNow")}
              </Link>
              <a href="#services" className="btn btn-line">
                {t("viewServices")}
              </a>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-(--hero-photo) pr-4 lg:pr-6">
            <div aria-hidden className="arch absolute inset-x-0 top-5 ml-4 bg-rose lg:top-7 lg:ml-6" />
            <div className="frame arch">
              <Photo name="curls" priority sizes="(min-width: 96rem) 24rem, (min-width: 24rem) 21rem, 90vw" />
            </div>
            <div className="relative -mt-12 ml-4 w-fit max-w-[90%] rounded-3xl bg-white px-6 py-4 shadow-soft lg:-mt-16 lg:-ml-10">
              <OpeningNow opening={opening} />
              {site && <p className="mt-1 ml-8 text-mauve">{site.address}</p>}
            </div>
          </div>
        </div>
        <div className="page pb-14 lg:pb-20">
          <BookingCard services={services} stylists={stylists} />
        </div>
      </section>

      <section id="services" className="section page scroll-mt-4">
        <div className="mb-10 max-w-[40rem] lg:mb-14">
          <h2 className="text-title">{t("popularTitle")}</h2>
          <p className="mt-4 text-lead text-mauve">{t("popularIntro")}</p>
        </div>
        {services.length === 0 ? (
          <p>{salon("noServices")}</p>
        ) : (
          <>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{popular.map(serviceCard)}</ul>
            <Link href="/services" className="btn btn-line mx-auto mt-10 flex w-full sm:w-fit">
              {t("allServices")}
            </Link>
            {usesStock(popular) && <p className="mt-6 text-sm text-mauve">{salon("stockShort")}</p>}
          </>
        )}
      </section>

      <section id="gallery" className="scroll-mt-0 bg-rose">
        <div className="section page">
          <div className="mb-10 grid gap-x-16 gap-y-4 lg:mb-14 lg:grid-cols-2 lg:items-end">
            <h2 className="text-title">{t("galleryTitle")}</h2>
            <p className="max-w-[34rem] text-lead">{t("galleryBody")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-12">
            {GALLERY.map(({ name, className, position, sizes }) => (
              <div key={name} className={`frame fade rounded-3xl ${className}`}>
                <Photo name={name} sizes={sizes} className={position} />
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
            <p>{salon("photoNote")}</p>
            <Link href="/gallery" className="btn btn-line max-sm:w-full">
              {t("seeGallery")}
            </Link>
          </div>
        </div>
      </section>

      <section className="on-dark bg-deep text-white">
        <div className="section page">
          <h2 className="text-title">{t("howTitle")}</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3 lg:mt-14 lg:gap-16">
            {steps.map(([title, body], i) => (
              <li key={title} className="flex gap-6 md:block">
                <span aria-hidden className="w-10 shrink-0 font-serif text-display leading-none text-rose md:block md:w-auto">
                  {i + 1}
                </span>
                <div className="md:mt-6">
                  <h3 className="text-item">{title}</h3>
                  <p className="mt-3 text-rose">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {stylists.length > 0 && (
        <section id="stylists" className="section page scroll-mt-0">
          <h2 className="text-title">{t("stylistsTitle")}</h2>
          {stylists.some((s) => s.isSample) && <p className="mt-4 max-w-[40rem] text-lead text-mauve">{salon("stylistsSample")}</p>}
          <ul className="mt-10 grid gap-5 md:grid-cols-3 lg:mt-14">
            {stylists.map((s, i) => (
              <li key={s.id} className="flex gap-5 rounded-4xl bg-blush p-3 md:flex-col md:gap-0">
                <div className="flex w-28 shrink-0 items-end justify-center rounded-3xl bg-rose px-4 pt-6 md:w-auto md:pt-10">
                  <Portrait stylist={s} index={i} sizes="10rem" className="h-32 w-full text-5xl md:h-40 md:w-32 md:text-6xl" />
                </div>
                <div className="py-3 pr-2 md:px-4 md:pt-6 md:pb-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <h3 className="text-item">{s.name}</h3>
                    {s.isSample && <span className="rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-plum">{salon("sample")}</span>}
                  </div>
                  {!s.isSample && <p className="mt-2 text-mauve">{s.bio}</p>}
                  <ul className="mt-3 text-mauve">
                    {s.services.map(({ slug, name }) => (
                      <li key={slug}>{name}</li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/stylists" className="btn btn-line mx-auto mt-10 flex w-full sm:w-fit">
            {t("seeStylists")}
          </Link>
        </section>
      )}

      <section id="about" className="scroll-mt-0 bg-blush">
        <div className="section page grid items-center gap-x-20 gap-y-10 md:grid-cols-2">
          <div className="frame fade arch mx-auto w-full max-w-[22rem]">
            <Photo name="styled" sizes="(min-width: 24rem) 22rem, 90vw" />
          </div>
          <div>
            <h2 className="text-title">{t("aboutTitle")}</h2>
            {site && <p className="mt-6 max-w-[34rem] text-lead">{site.aboutText}</p>}
            <Link href="/about" className="btn btn-line mt-8">
              {t("seeAbout")}
            </Link>
          </div>
        </div>
      </section>

      <section id="visit" className="section page grid scroll-mt-0 gap-x-20 gap-y-12 lg:grid-cols-2">
        <div>
          <h2 className="text-title">{t("visitHeading")}</h2>
          {site && (
            <>
              <h3 className="mt-8 font-sans text-lg font-semibold">{salon("addressTitle")}</h3>
              <p className="mt-1 text-lead">{site.address}</p>
              <a href={mapUrl(site.position)} className="link mt-1">
                <PinIcon />
                {common("openMap")}
              </a>
            </>
          )}
          <h3 className="mt-8 font-sans text-lg font-semibold">{salon("visitTitle")}</h3>
          <p className="mt-1 max-w-[32rem] text-mauve">{salon("visitBody")}</p>
          <ContactButtons className="mt-6" />
        </div>
        <div className="rounded-4xl bg-blush p-6 sm:p-10">
          <h3 className="text-item">{salon("hoursTitle")}</h3>
          <OpeningNow opening={opening} className="mt-2 mb-5" />
          <OpeningHours opening={opening} />
        </div>
      </section>

      <section className="bg-rose md:grid md:grid-cols-2">
        <div className="relative aspect-3/2 md:order-2 md:aspect-auto md:min-h-[22rem]">
          <Photo name="colour" sizes="(min-width: 48rem) 50vw, 100vw" />
        </div>
        <div className="flex flex-col items-start justify-center px-5 py-16 sm:px-10 md:py-16 lg:pr-16 lg:pl-[max(4rem,calc((100vw-var(--page))/2+4rem))]">
          <h2 className="text-title">{salon("ctaTitle")}</h2>
          <p className="mt-4 max-w-[28rem] text-lead">{salon("ctaBody")}</p>
          <Link href="/book" className="btn mt-8">
            {common("bookNow")}
          </Link>
        </div>
      </section>
    </>
  );
}
