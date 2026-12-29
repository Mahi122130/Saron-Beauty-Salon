import { getLocale, getTranslations } from "next-intl/server";
import { BookingBand } from "@/components/booking-band";
import { FlowerBranch } from "@/components/flowers";
import { ArrowIcon, ClockIcon } from "@/components/icons";
import { ServiceFilter } from "@/components/service-filter";
import { Portrait } from "@/components/stored-photo";
import { kindOfService, serviceKinds } from "@/content/home";
import { Link } from "@/i18n/navigation";
import { addDays, addisDate } from "@/lib/slots";
import { dateText, timeText, weekdayName } from "@/lib/time-text";
import { firstFreeTimes } from "@/server/booking/first-free";
import type { Slot } from "@/server/booking/slots";
import { getActiveStylists } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Stylists", "/stylists");

export default async function StylistsPage() {
  const [locale, now] = [await getLocale(), new Date()];
  const [t, home, salon, stylists, free] = await Promise.all([
    getTranslations("Stylists"),
    getTranslations("Home"),
    getTranslations("Salon"),
    getActiveStylists(locale),
    firstFreeTimes(now),
  ]);
  const when = ({ date, minutes, startsAt }: Slot) => {
    const today = addisDate(now);
    // From a week ahead, the name of the day alone would be misread as this week.
    const day =
      date === today ? salon("today") : date < addDays(today, 7) ? weekdayName(locale, new Date(`${date}T00:00:00Z`).getUTCDay()) : dateText(locale, startsAt, salon);
    return `${day}, ${timeText(locale, minutes, salon)}`;
  };
  const kindsOf = (s: (typeof stylists)[number]) => s.services.flatMap(({ slug }) => kindOfService[slug] ?? []);
  const kinds = serviceKinds.filter((kind) => stylists.some((s) => kindsOf(s).includes(kind)));

  const card = (s: (typeof stylists)[number], index: number) => {
    const slot = free.get(s.id);
    return (
      <article id={s.slug} className="lift flex h-full scroll-mt-8 flex-col rounded-4xl bg-white p-5 shadow-pink ring-1 ring-rose sm:p-8">
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-x-7">
          <Portrait stylist={s} index={index} sizes="(min-width: 40rem) 9rem, 6rem" className="aspect-square w-full text-5xl sm:text-6xl" />
          <div>
            <h2 className="text-title">{s.name}</h2>
            <p className="mt-1 text-mauve">{s.bio}</p>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-start pt-1">
          {slot && (
            <p className="mt-5 flex items-start gap-2 rounded-3xl bg-blush px-4 py-2 text-plum">
              <span className="grid h-[1lh] place-items-center">
                <ClockIcon />
              </span>
              <span>
                {t("firstFree")} <strong className="font-semibold">{when(slot)}</strong>
              </span>
            </p>
          )}
          {s.services.length > 0 && (
            <>
              <h3 className="mt-5 font-sans text-sm text-mauve">{t("offers")}</h3>
              <ul className="mt-1 mb-7 grid w-full gap-x-8 sm:grid-cols-2">
                {s.services.map(({ slug, name }) => (
                  <li key={slug} className="border-b border-rose">
                    <Link
                      href={`/book?service=${slug}&stylist=${s.slug}`}
                      prefetch={false}
                      className="group flex min-h-11 items-center justify-between gap-3 py-2 hover:text-plum hover:underline hover:underline-offset-4"
                    >
                      {name}
                      <span className="text-plum transition-transform group-hover:translate-x-1">
                        <ArrowIcon />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Link href={`/book?stylist=${s.slug}`} className="btn mt-auto w-full">
            {t("book", { name: s.name })}
          </Link>
        </div>
      </article>
    );
  };

  return (
    <>
      <section className="relative -mt-7 overflow-clip bg-rose pt-7">
        <FlowerBranch className="top-4 right-(--branch) hidden w-72 -scale-x-100 xl:block" />
        <div className="page relative grid items-center gap-x-12 gap-y-10 py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <h1 className="text-display">{t("title")}</h1>
            <p className="mt-5 max-w-[30rem] text-lead">{t("lead")}</p>
          </div>
          {stylists.length > 0 && (
            <ul className="mx-auto flex w-full max-w-[32rem] items-end justify-center">
              {stylists.slice(0, 5).map((s, i) => (
                <li key={s.id} className={`min-w-0 flex-1 not-first:-ml-2 ${i % 2 ? "mb-12" : ""}`}>
                  <a href={`#${s.slug}`} className="group block text-center font-semibold underline-offset-4 hover:underline">
                    <Portrait
                      stylist={s}
                      index={i}
                      sizes="8rem"
                      className="aspect-square w-full text-4xl ring-4 ring-rose transition-transform group-hover:-translate-y-2 sm:text-6xl"
                    />
                    <span className="mt-4 block">{s.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="page section">
        {stylists.length === 0 ? (
          <p>{t("none")}</p>
        ) : (
          <>
            <p className="font-serif text-title">{t("filter")}</p>
            <ServiceFilter
              label={t("filter")}
              all={home("filterAll")}
              kinds={kinds.map((kind) => ({ kind, label: home(kind) }))}
              items={stylists.map((s, i) => ({ id: s.id, kinds: kindsOf(s), card: card(s, i) }))}
              className="lg:grid-cols-2 lg:gap-7"
            />
          </>
        )}
      </section>

      <BookingBand />
    </>
  );
}
