import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSiteInfo } from "@/server/content";
import { PhoneIcon } from "./icons";

/** Keeps "Book now" within reach of the thumb on phones and tablets. */
export async function BookingBar() {
  const [t, site] = await Promise.all([getTranslations("Common"), getSiteInfo(await getLocale())]);
  return (
    <div className="on-dark sticky bottom-0 z-10 flex gap-3 bg-espresso px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-cream sm:px-10 lg:hidden">
      <Link href="/#visit" className="btn btn-gold flex-1">
        {t("bookNow")}
      </Link>
      {site && (
        <a href={`tel:${site.phone}`} aria-label={t("callSalon")} className="btn btn-line px-4">
          <PhoneIcon />
        </a>
      )}
    </div>
  );
}
