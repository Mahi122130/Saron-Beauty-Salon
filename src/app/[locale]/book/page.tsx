import { getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/contact-buttons";
import { OpeningNow } from "@/components/opening";
import { getOpening } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Book", "/book");

/** Until online booking works (Phase 3), this page says so and offers only a call or a message. */
export default async function BookPage() {
  const [t, opening] = await Promise.all([getTranslations("Book"), getOpening(new Date())]);
  const ready = [t("ready1"), t("ready2"), t("ready3"), t("ready4")];
  return (
    <div id="book" className="bg-rose pt-8 lg:pt-14">
      <div className="mx-auto max-w-[50rem] rounded-t-[min(50vw,25rem)] bg-white px-8 pt-28 pb-16 text-center sm:px-16 sm:pt-40 lg:pb-24">
        <h1 className="mx-auto max-w-[36rem] text-title">{t("title")}</h1>
        <p className="mx-auto mt-5 max-w-[32rem] text-lead">{t("notOpen")}</p>
        <ContactButtons message={t("prefill")} className="mt-8 justify-center" />
        <OpeningNow opening={opening} className="mt-6 justify-center text-left" />
        <section className="mt-12 rounded-4xl bg-blush p-6 text-left sm:p-10">
          <h2 className="text-item">{t("readyTitle")}</h2>
          <ul className="mt-3">
            {ready.map((item) => (
              <li key={item} className="border-t border-rose py-3 first:border-t-0">
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
