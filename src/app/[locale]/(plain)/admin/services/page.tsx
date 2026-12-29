import { getTranslations } from "next-intl/server";
import { Badge, nameIn, Row, texts } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin/access";
import { adminMetadata } from "@/server/admin/page";
import { listServices } from "@/server/admin/services";

export const generateMetadata = adminMetadata("services");

export default async function ServicesPage() {
  const admin = await requireAdmin();
  const [t, salon, text, services] = await Promise.all([getTranslations("Admin"), getTranslations("Salon"), texts(), listServices(admin)]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">{t("nav.services")}</h1>
        <Link href="/admin/services/new" className="btn">{t("services.new")}</Link>
      </div>
      {services.length === 0 && <p className="mt-8">{t("nothingFound")}</p>}
      <ul className="mt-6">
        {services.map((s) => (
          <Row key={s.id} href={`/admin/services/${s.id}`} title={nameIn(s.translations, text.locale)} badge={!s.isActive && <Badge tone="warn">{t("hidden")}</Badge>}>
            <p>{[text.price(s.priceSantim), salon("duration", { minutes: String(s.durationMin) }), t("services.stylists", { count: String(s._count.stylists) })].join(" · ")}</p>
            {s.translations.some((row) => row.needsReview) && <p>{t("toReview")}</p>}
          </Row>
        ))}
      </ul>
    </>
  );
}
