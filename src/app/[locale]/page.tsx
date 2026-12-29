import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { BookingCard } from "@/components/booking/booking-card";
import { ContactButtons } from "@/components/contact-buttons";
import { FlowerBranch } from "@/components/flowers";
import { PinIcon } from "@/components/icons";
import { OpeningHours, OpeningNow } from "@/components/opening";
import { Photo } from "@/components/photo";
import { ServiceFilter } from "@/components/service-filter";
import { StructuredData } from "@/components/structured-data";
import { Portrait, ServicePhoto } from "@/components/stored-photo";
import { featuredService, kindOfService, mapUrl, serviceKinds } from "@/content/home";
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

/** A photo of hair being looked after, with the kind of care written on it. */
function CarePhoto({ name, label, className, position, sizes }: { name: PhotoName; label: string; className: string; position?: string; sizes: string }) {
  return (
    <div className="relative">
      <div className={`frame shadow-pink ${className}`}>
        <Photo name={name} sizes={sizes} className={position} />
      </div>
      <span className="absolute inset-x-0 -bottom-4 mx-auto w-fit max-w-full rounded-full bg-white px-4 py-1 text-center text-sm font-semibold text-plum shadow-soft">{label}</span>
    </div>
  );
}

export default async function HomePage() {
  const locale = await getLocale();
  const [t, salon, common, servicesText, format, site, services, stylists, opening] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getTranslations("Services"),
    getFormatter(),
    getSiteInfo(locale),
    getActiveServices(locale),
    getActiveStylists(locale),
    getOpening(new Date()),
  ]);

  const featured = services.find((s) => s.slug === featuredService) ?? services[0];
  const price = (santim: number) => salon("price", { amount: format.number(santim / 100) });
  const care = [
    [t("care1Title"), t("care1Body")],
    [t("care2Title"), t("care2Body")],
    [t("care3Title"), t("care3Body")],
  ] as const;
  const kinds = serviceKinds.filter((kind) => services.some((s) => kindOfService[s.slug] === kind));
  const steps = [
    [t("step1Title"), t("step1Body")],
    [t("step2Title"), t("step2Body")],
    [t("step3Title"), t("step3Body")],
  ];

  const serviceCard = (s: (typeof services)[number]) => (
    <Link href={`/book?service=${s.slug}`} className="group flex h-full flex-col rounded-4xl bg-blush p-3">
      <span className="frame fade block aspect-5/4 rounded-3xl">
        <ServicePhoto service={s} sizes="(min-width: 64rem) 24rem, (min-width: 40rem) 45vw, 90vw" className="object-[50%_25%]" />
      </span>
      <span className="flex flex-1 flex-col px-3 pt-5 pb-3">
        <span className="font-serif text-item group-hover:text-plum">{s.name}</span>
        <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 pt-2 tabular-nums">
          <span className="font-semibold text-plum">{price(s.priceSantim)}</span>
          <span className="text-mauve">{salon("duration", { minutes: String(s.durationMin) })}</span>
        </span>
      </span>
    </Link>
  );

  return (
    <>
      <StructuredData />
      <section id="hero" className="-mt-7 overflow-hidden bg-rose pt-7">
        <div className="relative mx-auto max-w-[90rem] nav:h-[min(47vw,42.5rem)]">
          <div aria-hidden className="glow absolute top-0 left-1/2 h-[min(110vw,40rem)] w-[min(130vw,48rem)] -translate-x-1/2" />
          <p aria-hidden className="word relative pt-3 nav:absolute nav:inset-x-0 nav:top-0 nav:pt-2">
            {t("shortName")}
          </p>
          <div className="relative mx-auto -mt-[6vw] aspect-[984/936] w-[min(92vw,30rem)] nav:absolute nav:bottom-0 nav:left-1/2 nav:mt-0 nav:h-[min(44vw,40rem)] nav:w-auto nav:-translate-x-1/2">
            <Photo name="colourCutout" priority sizes="(min-width: 77rem) 42rem, (min-width: 33rem) 30rem, 92vw" />
          </div>
          <div className="relative flex flex-col gap-5 bg-rose px-5 pt-6 pb-8 sm:px-10 md:flex-row md:items-center md:justify-between nav:static nav:bg-transparent nav:p-0">
            <div className="flex flex-col gap-5 nav:absolute nav:right-10 nav:bottom-14 nav:max-w-[18rem] nav:items-end nav:text-right">
              <h1 className="text-title">{t("title")}</h1>
              <Link href="/book" className="btn sm:self-start nav:self-end">
                {common("bookNow")}
              </Link>
            </div>
            {featured && (
              <Link
                href={`/book?service=${featured.slug}`}
                className="group flex items-center gap-4 rounded-[4rem] bg-blush p-3 pr-8 shadow-soft nav:absolute nav:bottom-14 nav:left-10 nav:max-w-[19rem]"
              >
                <span className="relative size-20 shrink-0 overflow-hidden rounded-full bg-rose">
                  <ServicePhoto service={featured} sizes="5rem" />
                </span>
                <span>
                  <span className="block font-serif text-item">{featured.name}</span>
                  <span className="block tabular-nums">{price(featured.priceSantim)}</span>
                  <span className="block font-semibold text-plum underline decoration-1 underline-offset-[0.35em] group-hover:decoration-2">{servicesText("book")}</span>
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <section id="services" className="scroll-mt-4 bg-rose lg:px-4">
        <div className="mx-auto max-w-[88rem] rounded-t-[2.75rem] bg-white">
          <div className="page py-12 lg:py-14">
            <h2 className="text-title">{t("servicesTitle")}</h2>
            <p className="mt-3 max-w-[40rem] text-lead text-mauve">{t("servicesIntro")}</p>
            {services.length === 0 ? (
              <p className="mt-6">{salon("noServices")}</p>
            ) : (
              <>
                <ServiceFilter
                  label={t("filter")}
                  all={t("filterAll")}
                  kinds={kinds.map((kind) => ({ kind, label: t(kind) }))}
                  items={services.map((s) => ({ id: s.id, kind: kindOfService[s.slug], card: serviceCard(s) }))}
                />
                <Link href="/services" className="btn btn-line mx-auto mt-10 flex w-full sm:w-fit">
                  {t("allServices")}
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="bg-blush">
        <div className="page py-12 lg:py-16">
          <BookingCard services={services} stylists={stylists} />
        </div>
      </div>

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
          <Link href="/gallery" className="btn btn-line mx-auto mt-8 flex w-full sm:w-fit">
            {t("seeGallery")}
          </Link>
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

      <section id="about" className="relative scroll-mt-0 overflow-clip bg-blush">
        <FlowerBranch className="-top-6 right-(--branch) hidden w-72 -scale-x-100 lg:block" />
        <FlowerBranch className="-bottom-24 left-(--branch) hidden w-72 lg:block" />
        <div className="page relative grid items-center gap-x-16 gap-y-10 py-12 md:grid-cols-2 lg:py-16">
          <div className="mx-auto grid w-full max-w-[29rem] grid-cols-[1.15fr_1fr] items-center gap-3 sm:gap-4">
            <CarePhoto name="styled" label={t("care3Title")} className="arch" sizes="(min-width: 32rem) 15rem, 50vw" />
            <div className="grid gap-7">
              <CarePhoto name="wash" label={t("care1Title")} className="aspect-square rounded-full" sizes="(min-width: 32rem) 13rem, 45vw" />
              <CarePhoto name="brush" label={t("care2Title")} className="aspect-4/3 rounded-3xl" position="object-[40%_50%]" sizes="(min-width: 32rem) 20rem, 65vw" />
            </div>
          </div>
          <div>
            <h2 className="text-title">{t("aboutTitle")}</h2>
            {site && <p className="mt-4 max-w-[34rem]">{site.aboutText}</p>}
            <dl className="mt-6 max-w-[30rem] divide-y divide-petal border-y border-petal">
              {care.map(([title, body]) => (
                <div key={title} className="grid grid-cols-[minmax(6.5rem,auto)_1fr] items-baseline gap-x-4 py-3">
                  <dt className="font-serif text-item text-plum">{title}</dt>
                  <dd>{body}</dd>
                </div>
              ))}
            </dl>
            <Link href="/about" className="btn btn-line mt-7">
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
          <Photo name="curls" sizes="(min-width: 48rem) 50vw, 100vw" className="object-[50%_35%]" />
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
