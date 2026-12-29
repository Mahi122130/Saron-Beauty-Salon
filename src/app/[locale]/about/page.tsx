import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCall } from "@/components/closing-call";
import { Facts } from "@/components/facts";
import { FlowerBadge, FlowerBranch } from "@/components/flowers";
import { ChatIcon, ClockIcon, TagIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { StructuredData } from "@/components/structured-data";
import { Link } from "@/i18n/navigation";
import { getSiteInfo } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("About", "/about");

export default async function AboutPage() {
  const [t, common, site] = await Promise.all([
    getTranslations("About"),
    getTranslations("Common"),
    getSiteInfo(await getLocale()),
  ]);
  const points = [
    { icon: <TagIcon />, title: t("point1Title"), body: t("point1Body") },
    { icon: <ClockIcon />, title: t("point2Title"), body: t("point2Body") },
    { icon: <ChatIcon />, title: t("point3Title"), body: t("point3Body") },
  ];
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
            <p className="mt-4 text-center text-sm">{t("photoNote")}</p>
          </div>
        </div>
      </section>

      <Facts />

      <section className="py-3 sm:py-5">
        <div className="on-dark relative overflow-clip rounded-[2rem] bg-deep text-white sm:rounded-[3rem]">
          <div className="zoom relative aspect-4/3 overflow-clip md:absolute md:inset-y-0 md:right-0 md:aspect-auto md:w-[72%]">
            <Photo name="interior" sizes="(min-width: 48rem) 72vw, 100vw" />
            <div className="absolute inset-0 bg-linear-to-t from-deep to-transparent to-40% md:bg-linear-to-r md:to-55%" />
          </div>
          <div className="page relative pt-4 pb-10 md:flex md:min-h-[36rem] md:items-center md:py-12">
            <div className="rise md:w-[36%]">
              <h2 className="text-title">{t("homeTitle")}</h2>
              {site && <p className="mt-4 text-lead text-rose">{site.address}</p>}
              <Link href="/contact" className="btn mt-7">
                {common("visit")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-clip bg-linear-to-b from-white to-blush">
        <FlowerBranch className="top-0 -right-20 w-44 -scale-x-100 sm:w-56 lg:top-6 lg:right-(--branch) lg:w-80" />
        <FlowerBranch className="-bottom-16 -left-20 hidden w-56 md:block lg:-bottom-24 lg:left-(--branch) lg:w-80" />
        <div className="page section relative">
          <h2 className="text-title max-md:pr-20">{t("planTitle")}</h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3 lg:mt-10 lg:gap-6">
            {points.map(({ icon, title, body }) => (
              <li key={title} className="rise lift rounded-4xl bg-white p-7 shadow-pink ring-1 ring-rose lg:p-9">
                <FlowerBadge>{icon}</FlowerBadge>
                <h3 className="mt-6 text-item">{title}</h3>
                <p className="mt-3 text-mauve">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <ClosingCall />
    </>
  );
}
