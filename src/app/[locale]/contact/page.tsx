import { getLocale, getTranslations } from "next-intl/server";
import { BookingBand } from "@/components/booking-band";
import { ContactButtons } from "@/components/contact-buttons";
import { ContactWays } from "@/components/contact-ways";
import { FlowerBranch } from "@/components/flowers";
import { ChatIcon } from "@/components/icons";
import { OpeningHours, OpeningNow } from "@/components/opening";
import { Photo } from "@/components/photo";
import { ShopFront } from "@/components/shop-front";
import { StructuredData } from "@/components/structured-data";
import { whatsappUrl } from "@/lib/phone";
import { getOpening, getSiteInfo } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Contact", "/contact");

export default async function ContactPage() {
  const [t, home, salon, site, opening] = await Promise.all([
    getTranslations("Contact"),
    getTranslations("Home"),
    getTranslations("Salon"),
    getSiteInfo(await getLocale()),
    getOpening(new Date()),
  ]);
  const questions = [t("ask1"), t("ask2"), t("ask3")];
  return (
    <>
      <StructuredData />
      <section className="relative -mt-7 overflow-clip bg-rose pt-7">
        <FlowerBranch className="-bottom-24 left-(--branch) hidden w-72 xl:block" />
        <FlowerBranch className="top-4 right-(--branch) hidden w-72 -scale-x-100 lg:block" />
        <div className="page relative grid items-center gap-x-12 gap-y-6 pt-10 pb-14 lg:grid-cols-2 lg:pt-12">
          <div>
            <OpeningNow opening={opening} className="w-fit rounded-3xl bg-white px-5 py-2" />
            <h1 className="mt-6 text-display">{t("title")}</h1>
            <p className="mt-5 max-w-[30rem] text-lead">{t("lead")}</p>
            <ContactButtons className="mt-8" />
          </div>
          <div className="mx-auto w-full max-w-[30rem]">
            <div className="relative mx-auto aspect-[984/936] w-[88%]">
              <div aria-hidden className="absolute inset-x-[6%] bottom-0 aspect-square rounded-full bg-petal" />
              <Photo name="colourCutout" priority sizes="(min-width: 34rem) 27rem, 80vw" className="mask-b-from-75%" />
            </div>
            {site && (
              <div className="relative -mt-14">
                <ul className="grid gap-2.5">
                  {questions.map((question, i) => (
                    <li key={question} className={`pop ${i === 1 ? "justify-self-end" : "justify-self-start"}`}>
                      <a
                        href={whatsappUrl(site.whatsapp, question)}
                        className={`flex min-h-12 items-center gap-3 rounded-3xl bg-white px-5 py-2.5 font-semibold text-plum shadow-pink transition-colors hover:bg-plum hover:text-white ${i === 1 ? "rounded-br-md" : "rounded-bl-md"}`}
                      >
                        <ChatIcon />
                        {question}
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-center text-sm">{t("askTitle")}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="page section grid items-center gap-x-16 gap-y-8 lg:grid-cols-2">
        <div>
          <h2 className="text-title">{home("visitHeading")}</h2>
          <ContactWays className="mt-6" />
        </div>
        <ShopFront opening={opening} className="mx-auto max-w-[30rem]" />
      </section>

      <section className="bg-blush">
        <div className="page py-12 lg:py-16">
          <h2 className="mb-8 text-title lg:text-center">{salon("hoursTitle")}</h2>
          <OpeningHours opening={opening} />
        </div>
      </section>
      <BookingBand />
    </>
  );
}
