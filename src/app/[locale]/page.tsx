import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ChatIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { mapUrl, popularServices, servicePhotos } from "@/content/home";
import type { PhotoName } from "@/content/photos";
import { localeAlternates } from "@/i18n/metadata";
import { Link } from "@/i18n/navigation";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { addisNow, openingStatus } from "@/lib/opening";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { clockTime, weekdayName } from "@/lib/time-text";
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

const ARCH_COLOURS = ["bg-plum text-white", "bg-white text-plum", "bg-deep text-rose"];

export default async function HomePage() {
  const locale = await getLocale();
  const now = new Date();
  const [t, common, format, site, services, stylists, { hours, closedForNow }] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Common"),
    getFormatter(),
    getSiteInfo(locale),
    getActiveServices(locale),
    getActiveStylists(locale),
    getOpening(now),
  ]);

  /** "8:30 AM", with the Ethiopian clock added in Amharic and Afaan Oromo. */
  const time = (minutes: number) => {
    const clock = clockTime(locale, minutes);
    return locale === "en" ? clock : t("timeWithLocal", { time: clock, local: ethiopianClock(minutes) });
  };
  const status = closedForNow ? ({ state: "closed" } as const) : openingStatus(hours, now);
  const statusText =
    status.state === "open"
      ? t("open", { time: time(status.until) })
      : status.state === "opensToday"
        ? t("opensToday", { time: time(status.at) })
        : status.state === "opensLater"
          ? t("opensLater", { weekday: weekdayName(locale, status.weekday), time: time(status.at) })
          : t("closed");
  const today = addisNow(now).weekday;
  const popular = services.filter((s) => popularServices.includes(s.slug));
  const others = services.filter((s) => !popularServices.includes(s.slug));
  const steps = [
    [t("step1Title"), t("step1Body")],
    [t("step2Title"), t("step2Body")],
    [t("step3Title"), t("step3Body")],
  ];

  const serviceCard = (s: (typeof services)[number], wide = false) => {
    const photo = servicePhotos[s.slug];
    return (
      <li key={s.id} className={`group flex flex-col rounded-4xl bg-blush p-3 ${wide ? "sm:flex-row sm:items-center" : ""}`}>
        <div className={`frame fade aspect-5/4 rounded-3xl ${wide ? "sm:aspect-square sm:w-2/5 sm:shrink-0" : "sm:aspect-4/5"}`}>
          {photo && <Photo name={photo} sizes="(min-width: 80rem) 19rem, (min-width: 40rem) 45vw, 90vw" className="object-[50%_25%]" />}
        </div>
        <div className="flex flex-1 flex-col px-3 pt-5 pb-3">
          <h3 className="text-item">{s.name}</h3>
          <p className="mt-2 mb-5 text-mauve">{s.description}</p>
          <p className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 border-t border-rose pt-4 tabular-nums">
            <span className="text-lead font-semibold text-plum">{t("price", { amount: format.number(s.priceSantim / 100) })}</span>
            <span className="text-mauve">{t("duration", { minutes: String(s.durationMin) })}</span>
          </p>
        </div>
      </li>
    );
  };

  return (
    <>
      <section id="hero" className="overflow-hidden bg-blush">
        <div className="page grid items-center gap-x-16 gap-y-10 pt-10 pb-16 md:grid-cols-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-14 lg:pb-24">
          <div>
            <h1 className="text-display">{t("title")}</h1>
            <p className="mt-5 max-w-[32rem] text-lead text-mauve lg:mt-7">{t("intro")}</p>
            <div className="mt-7 flex flex-wrap gap-3 max-sm:*:grow lg:mt-10">
              <Link href="/#visit" className="btn">
                {common("bookNow")}
              </Link>
              <a href="#services" className="btn btn-line">
                {t("viewServices")}
              </a>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[30rem] pr-4 lg:pr-6">
            <div aria-hidden className="arch absolute inset-x-0 top-5 ml-4 bg-rose lg:top-7 lg:ml-6" />
            <div className="frame arch">
              <Photo name="curls" priority sizes="(min-width: 64rem) 29rem, (min-width: 48rem) 40vw, 90vw" />
            </div>
            <div className="relative -mt-12 ml-4 w-fit max-w-[90%] rounded-3xl bg-white px-6 py-4 shadow-soft lg:-mt-16 lg:-ml-10">
              <p className="flex items-baseline gap-3 font-semibold">
                <span
                  aria-hidden
                  className={`size-2.5 shrink-0 rounded-full ${status.state === "open" ? "bg-success" : "border-2 border-plum"}`}
                />
                {statusText}
              </p>
              {site && <p className="mt-1 text-mauve">{site.address}</p>}
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="section page scroll-mt-4">
        <div className="mb-10 max-w-[40rem] lg:mb-14">
          <h2 className="text-title">{t("popularTitle")}</h2>
          <p className="mt-4 text-lead text-mauve">{t("popularIntro")}</p>
        </div>
        {services.length === 0 ? (
          <p>{t("noServices")}</p>
        ) : (
          <>
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{popular.map((s) => serviceCard(s))}</ul>
            {others.length > 0 && (
              <details className="group/all mt-10">
                <summary className="btn btn-line mx-auto flex w-full cursor-pointer sm:w-fit list-none [&::-webkit-details-marker]:hidden">
                  <span className="group-open/all:hidden">{t("allServices")}</span>
                  <span className="hidden group-open/all:inline">{t("fewerServices")}</span>
                </summary>
                <ul className="mt-8 grid gap-5 lg:grid-cols-2">{others.map((s) => serviceCard(s, true))}</ul>
              </details>
            )}
            <p className="mt-6 text-sm text-mauve">{t("stockShort")}</p>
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
          <p className="mt-6">{t("photoNote")}</p>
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
          {stylists.some((s) => s.isSample) && <p className="mt-4 max-w-[40rem] text-lead text-mauve">{t("stylistsSample")}</p>}
          <ul className="mt-10 grid gap-5 md:grid-cols-3 lg:mt-14">
            {stylists.map((s, i) => (
              <li key={s.id} className="flex gap-5 rounded-4xl bg-blush p-3 md:flex-col md:gap-0">
                <div aria-hidden className="flex w-28 shrink-0 items-end justify-center rounded-3xl bg-rose px-4 pt-6 md:w-auto md:pt-10">
                  <span className={`grid h-32 w-full place-items-center rounded-t-full font-serif text-5xl md:h-52 md:w-40 md:text-7xl ${ARCH_COLOURS[i % ARCH_COLOURS.length]}`}>
                    {s.name[0]}
                  </span>
                </div>
                <div className="py-3 pr-2 md:px-4 md:pt-6 md:pb-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <h3 className="text-item">{s.name}</h3>
                    {s.isSample && <span className="rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-plum">{t("sample")}</span>}
                  </div>
                  {!s.isSample && <p className="mt-2 text-mauve">{s.bio}</p>}
                  <ul className="mt-3 text-mauve">
                    {s.services.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="about" className="scroll-mt-0 bg-blush">
        <div className="section page grid items-center gap-x-20 gap-y-10 md:grid-cols-2">
          <div className="frame fade arch mx-auto w-full max-w-[32rem]">
            <Photo name="styled" sizes="(min-width: 64rem) 32rem, (min-width: 48rem) 45vw, 90vw" />
          </div>
          <div>
            <h2 className="text-title">{t("aboutTitle")}</h2>
            {site && <p className="mt-6 max-w-[34rem] text-lead">{site.aboutText}</p>}
            <Link href="/#visit" className="btn btn-line mt-8">
              {common("visit")}
            </Link>
          </div>
        </div>
      </section>

      <section id="visit" className="section page grid scroll-mt-0 gap-x-20 gap-y-12 lg:grid-cols-2">
        <div>
          <h2 className="text-title">{t("visitHeading")}</h2>
          {site && (
            <>
              <h3 className="mt-8 font-sans text-lg font-semibold">{t("addressTitle")}</h3>
              <p className="mt-1 text-lead">{site.address}</p>
              <a href={mapUrl} className="link mt-1">
                <PinIcon />
                {common("openMap")}
              </a>
            </>
          )}
          <h3 className="mt-8 font-sans text-lg font-semibold">{t("visitTitle")}</h3>
          <p className="mt-1 max-w-[32rem] text-mauve">{t("visitBody")}</p>
          {site && (
            <div className="mt-6 flex flex-wrap gap-3 max-sm:*:grow">
              <a href={`tel:${site.phone}`} className="btn">
                <PhoneIcon />
                <span className="tabular-nums">{displayPhone(site.phone)}</span>
              </a>
              <a href={whatsappUrl(site.whatsapp)} className="btn btn-line">
                <ChatIcon />
                {t("whatsapp")}
              </a>
            </div>
          )}
        </div>
        <div className="rounded-4xl bg-blush p-6 sm:p-10">
          <h3 className="text-item">{t("hoursTitle")}</h3>
          <dl className="mt-4">
            {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
              const day = hours.find((h) => h.weekday === weekday);
              return (
                <div
                  key={weekday}
                  className={`flex flex-wrap items-baseline justify-between gap-x-6 border-t border-rose py-3 ${weekday === today ? "font-semibold text-plum" : ""}`}
                >
                  <dt>
                    {weekdayName(locale, weekday)}
                    {weekday === today && <span className="ml-3 rounded-full bg-rose px-3 py-0.5 text-sm">{t("today")}</span>}
                  </dt>
                  <dd className="ml-auto text-right tabular-nums">
                    {day ? (
                      <>
                        <span>{`${clockTime(locale, day.openMin)} – ${clockTime(locale, day.closeMin)}`}</span>
                        {locale !== "en" && (
                          <span className="block text-sm font-normal text-mauve">
                            {t("localHours", { range: `${ethiopianClock(day.openMin)} – ${ethiopianClock(day.closeMin)}` })}
                          </span>
                        )}
                      </>
                    ) : (
                      t("closedDay")
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </section>

      <section className="bg-rose md:grid md:grid-cols-2">
        <div className="relative aspect-3/2 md:order-2 md:aspect-auto md:min-h-[30rem]">
          <Photo name="colour" sizes="(min-width: 48rem) 50vw, 100vw" />
        </div>
        <div className="flex flex-col items-start justify-center px-5 py-16 sm:px-10 md:py-24 lg:pr-16 lg:pl-[max(4rem,calc((100vw-84rem)/2+4rem))]">
          <h2 className="text-title">{t("ctaTitle")}</h2>
          <p className="mt-4 max-w-[28rem] text-lead">{t("ctaBody")}</p>
          <Link href="/#visit" className="btn mt-8">
            {common("bookNow")}
          </Link>
        </div>
      </section>
    </>
  );
}
