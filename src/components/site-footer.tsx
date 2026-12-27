import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSiteInfo } from "@/server/content";

export async function SiteFooter() {
  const [t, site] = await Promise.all([getTranslations("Common"), getSiteInfo(await getLocale())]);
  return (
    <footer className="page flex flex-wrap items-end justify-between gap-x-12 gap-y-6 py-12">
      <div>
        <p className="font-serif text-xl">{t("salonName")}</p>
        {site && <p className="mt-1 text-cocoa">{site.address}</p>}
      </div>
      <Link href="/account" className="link">
        {t("account")}
      </Link>
    </footer>
  );
}
