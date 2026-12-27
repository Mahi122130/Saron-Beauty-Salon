import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { ChatIcon, PhoneIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { localeAlternates } from "@/i18n/metadata";
import { Link } from "@/i18n/navigation";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { addisNow, openingStatus } from "@/lib/opening";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { clockTime, weekdayName } from "@/lib/time-text";
import { getActiveServices, getOpening, getSiteInfo } from "@/server/content";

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
  const now = new Date();
  const [t, common, format, site, services, { hours, closedForNow }] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Common"),
    getFormatter(),
    getSiteInfo(locale),
    getActiveServices(locale),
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
  const longest = Math.max(1, ...services.map((s) => s.durationMin));

  return (
    <>
      <section className="lg:grid lg:min-h-[min(46rem,82svh)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="relative h-[46svh] min-h-72 lg:order-2 lg:h-auto">
          <Photo name="cornrows" priority sizes="(min-width: 64rem) 50vw, 100vw" className="object-[50%_30%]" />
          <p className="absolute bottom-0 left-0 max-w-[85%] bg-espresso px-5 py-3 text-cream sm:px-10 lg:px-8 lg:py-5">
            {status.state === "open" && <span aria-hidden className="mr-3 inline-block size-2 rounded-full bg-gold align-middle" />}
            {statusText}
          </p>
        </div>
        <div className="flex flex-col justify-end px-5 pt-10 pb-4 sm:px-10 lg:pr-16 lg:pb-14 lg:pl-[max(4rem,calc((100vw-84rem)/2+4rem))]">
          <h1 className="text-display">{t("title")}</h1>
          <p className="mt-6 max-w-[34rem] text-lead text-cocoa">{t("intro")}</p>
          <div className="mt-9 hidden flex-wrap gap-4 lg:flex">
            <Link href="/#visit" className="btn">
              {common("bookNow")}
            </Link>
            <a href="#services" className="btn btn-line">
              {t("services")}
            </a>
          </div>
        </div>
      </section>

      <section id="services" className="page scroll-mt-6 pt-20 pb-20 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-20 lg:pt-36 lg:pb-36">
        <div className="lg:sticky lg:top-10 lg:self-start">
          <h2 className="text-title">{t("services")}</h2>
          <p className="mt-4 max-w-[28rem] text-lead text-cocoa">{t("servicesIntro")}</p>
          <div className="relative mt-12 hidden aspect-4/5 lg:block">
            <Photo name="parting" sizes="(min-width: 84rem) 27rem, 33vw" />
          </div>
        </div>
        {services.length === 0 ? (
          <p className="mt-8">{t("noServices")}</p>
        ) : (
          <ul className="mt-10 grid gap-11 lg:mt-2 lg:gap-14">
            {services.map((s) => (
              <li key={s.id}>
                <div className="flex items-baseline justify-between gap-x-6">
                  <h3 className="min-w-0 font-serif text-item">{s.name}</h3>
                  <p className="shrink-0 text-lead font-semibold tabular-nums">
                    {t("price", { amount: format.number(s.priceSantim / 100) })}
                  </p>
                </div>
                <p className="mt-1 max-w-[36rem] text-cocoa">{s.description}</p>
                {/* The label has a fixed width, so that all braids share one scale. */}
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-4">
                  <div className="braid" style={{ "--braid-length": `${(s.durationMin / longest) * 100}%` } as CSSProperties} />
                  <p className="text-right text-cocoa tabular-nums">{t("duration", { minutes: String(s.durationMin) })}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="page grid gap-10 pb-20 lg:grid-cols-12 lg:gap-x-10 lg:pb-36">
        <div className="relative -mx-5 aspect-4/5 sm:mx-0 lg:col-span-7 lg:aspect-auto">
          <Photo name="beads" sizes="(min-width: 64rem) 56vw, 100vw" className="object-[50%_70%]" />
        </div>
        <div className="grid content-between gap-10 lg:col-span-5">
          <div className="lg:pt-10">
            <h2 className="text-title">{t("styleTitle")}</h2>
            <p className="mt-5 max-w-[28rem] text-lead text-cocoa">{t("styleBody")}</p>
          </div>
          <div>
            <div className="relative ml-auto aspect-4/5 w-3/4 lg:w-full">
              <Photo name="twists" sizes="(min-width: 64rem) 38vw, 75vw" />
            </div>
            <p className="mt-4 text-sm text-cocoa">{t("photoNote")}</p>
          </div>
        </div>
      </section>

      <section id="visit" className="on-dark bg-espresso text-cream">
        <div className="page grid gap-16 py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-24 lg:py-32">
          <div>
            <h2 className="text-title">{t("visitTitle")}</h2>
            <p className="mt-5 max-w-[32rem] text-lead text-sand">{t("visitBody")}</p>
            {site && (
              <>
                <div className="mt-9 flex flex-wrap gap-4">
                  <a href={`tel:${site.phone}`} className="btn btn-gold">
                    <PhoneIcon />
                    <span className="tabular-nums">{displayPhone(site.phone)}</span>
                  </a>
                  <a href={whatsappUrl(site.whatsapp)} className="btn btn-line">
                    <ChatIcon />
                    {t("whatsapp")}
                  </a>
                </div>
                <h3 className="mt-14 text-lg font-semibold text-gold">{t("addressTitle")}</h3>
                <p className="mt-2 text-lead">{site.address}</p>
              </>
            )}
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gold">{t("hoursTitle")}</h3>
            <dl className="mt-4">
              {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
                const day = hours.find((h) => h.weekday === weekday);
                return (
                  <div
                    key={weekday}
                    className={`flex flex-wrap items-baseline justify-between gap-x-6 border-t border-cocoa py-3 ${weekday === today ? "font-semibold" : "text-sand"}`}
                  >
                    <dt>
                      {weekdayName(locale, weekday)}
                      {weekday === today && <span className="ml-3 text-gold">{t("today")}</span>}
                    </dt>
                    <dd className="text-right tabular-nums">
                      {day ? (
                        <>
                          <span>{`${clockTime(locale, day.openMin)} – ${clockTime(locale, day.closeMin)}`}</span>
                          {locale !== "en" && (
                            <span className="block text-sm font-normal text-sand">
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
        </div>
      </section>
    </>
  );
}
