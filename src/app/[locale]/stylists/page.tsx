import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCall } from "@/components/closing-call";
import { Portrait } from "@/components/stored-photo";
import { Link } from "@/i18n/navigation";
import { getActiveStylists } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Stylists", "/stylists");

export default async function StylistsPage() {
  const [t, salon, stylists] = await Promise.all([
    getTranslations("Stylists"),
    getTranslations("Salon"),
    getActiveStylists(await getLocale()),
  ]);
  const drop = ["", "lg:mt-20", "lg:mt-40"]; // each profile sits a step lower than the one before
  return (
    <>
      <div className="bg-rose">
        <div className="page pt-10 pb-36 lg:pt-14 lg:pb-52">
          <h1 className="max-w-[52rem] text-display">{t("title")}</h1>
          {stylists.some((s) => s.isSample) && <p className="mt-5 max-w-[36rem] text-lead">{salon("stylistsSample")}</p>}
        </div>
      </div>
      <div className="page pb-20 lg:pb-28">
        {stylists.length === 0 && <p className="mt-16">{t("none")}</p>}
        <div className="-mt-24 grid gap-8 md:grid-cols-3 md:items-start lg:-mt-40 lg:gap-10">
          {stylists.map((s, i) => (
            <article key={s.id} className={`rounded-4xl bg-blush p-6 shadow-soft lg:p-8 ${drop[i % drop.length]}`}>
              <Portrait stylist={s} index={i * 2} sizes="(min-width: 48rem) 14rem, 55vw" className="mx-auto aspect-4/5 w-3/5 rounded-b-3xl text-6xl" />
              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-1">
                <h2 className="text-title">{s.name}</h2>
                {s.isSample && <span className="rounded-full bg-white px-3 py-0.5 text-sm font-semibold text-plum">{salon("sample")}</span>}
              </div>
              {!s.isSample && <p className="mt-3">{s.bio}</p>}
              {s.services.length > 0 && (
                <>
                  <h3 className="mt-5 font-sans text-sm text-mauve">{t("offers")}</h3>
                  <ul className="mt-1">
                    {s.services.map(({ slug, name }) => (
                      <li key={slug} className="border-t border-rose first:border-t-0">
                        <Link href={`/services#${slug}`} className="flex min-h-11 items-center py-2 underline-offset-4 hover:underline">
                          {name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <Link href={`/book?stylist=${s.slug}`} className="btn btn-line mt-6">
                {t("book", { name: s.name })}
              </Link>
            </article>
          ))}
        </div>
        <div className="mt-16 max-w-[44rem] lg:mt-24">
          <h2 className="text-title">{t("chooseTitle")}</h2>
          <p className="mt-4 text-lead text-mauve">{t("chooseBody")}</p>
        </div>
      </div>
      <ClosingCall />
    </>
  );
}
