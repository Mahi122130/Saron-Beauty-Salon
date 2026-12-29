import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ClosingCall } from "@/components/closing-call";
import { Facts } from "@/components/facts";
import { ChatIcon, ClockIcon, TagIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { StructuredData } from "@/components/structured-data";
import { photos } from "@/content/photos";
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
    { icon: <TagIcon />, title: t("point1Title"), body: t("point1Body") },
    { icon: <ClockIcon />, title: t("point2Title"), body: t("point2Body") },
    { icon: <ChatIcon />, title: t("point3Title"), body: t("point3Body") },
  ];
  const credit = (href: string) =>
    function CreditLink(text: ReactNode) {
      return (
        <a href={href} className="text-plum underline underline-offset-4">
          {text}
        </a>
      );
    };
  return (
    <>
      <StructuredData />
      <section className="-mt-7 overflow-hidden bg-rose pt-7">
        <div className="page grid items-center gap-x-16 gap-y-12 py-12 md:grid-cols-2 lg:py-16">
          <div>
            <h1 className="text-display">{t("title")}</h1>
            {site && <p className="mt-6 max-w-[34rem] text-lead">{site.aboutText}</p>}
            <div className="mt-8 flex flex-wrap gap-3 max-sm:*:grow">
              <Link href="/book" className="btn">
                {common("bookNow")}
              </Link>
              <Link href="/contact" className="btn btn-line">
                {common("visit")}
              </Link>
            </div>
          </div>
          <div>
            <div className="relative mx-auto w-full max-w-[30rem] pb-10 pl-[22%]">
              <div className="frame arch">
                <Photo name="pin" priority sizes="(min-width: 48rem) 24rem, 72vw" className="object-[62%_50%]" />
              </div>
              <div className="absolute bottom-0 left-0 w-[44%] rounded-b-[2.25rem] rounded-t-full bg-rose p-2">
                <div className="frame arch">
                  <Photo name="brush" sizes="(min-width: 48rem) 13rem, 40vw" className="object-[45%_50%]" />
                </div>
              </div>
            </div>
            <p className="mt-4 text-center text-sm">{salon("stockShort")}</p>
          </div>
        </div>
      </section>

      <Facts />

      <section className="page pt-14 lg:pt-20">
        <div className="on-dark relative overflow-hidden rounded-4xl bg-deep text-white">
          <div className="relative aspect-4/3 md:absolute md:inset-y-0 md:right-0 md:aspect-auto md:w-[68%]">
            <Photo name="interior" sizes="(min-width: 48rem) 52rem, 100vw" />
            <div className="absolute inset-0 bg-linear-to-t from-deep to-transparent to-40% md:bg-linear-to-r md:to-55%" />
          </div>
          <div className="relative px-6 pt-4 pb-8 sm:px-10 md:flex md:min-h-[30rem] md:w-[42%] md:flex-col md:items-start md:justify-center md:py-12 lg:pl-14">
            <h2 className="text-title">{t("homeTitle")}</h2>
            {site && <p className="mt-4 text-lead text-rose">{site.address}</p>}
            <Link href="/contact" className="btn mt-7">
              {common("visit")}
            </Link>
          </div>
        </div>
        <p className="mt-4 text-sm text-mauve">
          {t.rich("homeNote", { photo: credit(photos.interior.source), license: credit(photos.interior.license) })}
        </p>
      </section>

      <section className="page section">
        <h2 className="text-title">{t("planTitle")}</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3 lg:mt-10 lg:gap-6">
          {points.map(({ icon, title, body }) => (
            <li key={title} className="rounded-4xl bg-blush p-7 lg:p-9">
              <span className="grid size-14 place-items-center rounded-full bg-rose text-plum">{icon}</span>
              <h3 className="mt-6 text-item">{title}</h3>
              <p className="mt-3 text-mauve">{body}</p>
            </li>
          ))}
        </ul>
      </section>
      <ClosingCall />
    </>
  );
}
