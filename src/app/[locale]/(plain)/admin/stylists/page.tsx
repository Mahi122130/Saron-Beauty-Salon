import { getTranslations } from "next-intl/server";
import { Badge, nameIn, Row, texts } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin/access";
import { adminMetadata } from "@/server/admin/page";
import { listStylists } from "@/server/admin/stylists";

export const generateMetadata = adminMetadata("stylists");

export default async function StylistsPage() {
  const admin = await requireAdmin();
  const [t, text, stylists] = await Promise.all([getTranslations("Admin"), texts(), listStylists(admin)]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">{t("nav.stylists")}</h1>
        <Link href="/admin/stylists/new" className="btn">{t("stylists.new")}</Link>
      </div>
      {stylists.length === 0 && <p className="mt-8">{t("nothingFound")}</p>}
      <ul className="mt-6">
        {stylists.map((s) => (
          <Row key={s.id} href={`/admin/stylists/${s.id}`} title={nameIn(s.translations, text.locale)} badge={!s.isActive && <Badge tone="warn">{t("hidden")}</Badge>}>
            <p>{[t("stylists.services", { count: String(s._count.services) }), t(s.user ? "stylists.canSignIn" : "stylists.cannotSignIn")].join(" · ")}</p>
            {s.translations.some((row) => row.needsReview) && <p>{t("toReview")}</p>}
          </Row>
        ))}
      </ul>
    </>
  );
}
