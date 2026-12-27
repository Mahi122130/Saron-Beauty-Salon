import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** The last band of a page: one sentence and "Book now". */
export function ClosingCall() {
  const [t, common] = [useTranslations("Salon"), useTranslations("Common")];
  return (
    <section className="bg-rose">
      <div className="page flex flex-col gap-x-16 gap-y-8 py-16 md:flex-row md:items-center md:justify-between lg:py-24">
        <div>
          <h2 className="text-title">{t("ctaTitle")}</h2>
          <p className="mt-4 max-w-[34rem] text-lead">{t("ctaBody")}</p>
        </div>
        <Link href="/book" className="btn shrink-0 self-start md:self-center">
          {common("bookNow")}
        </Link>
      </div>
    </section>
  );
}
