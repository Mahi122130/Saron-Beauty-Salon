import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AdminForm, Check, Field } from "@/components/admin/form";
import { ActionNotice, LanguageFields, nameIn, texts, type Query } from "@/components/admin/parts";
import { PhotoFields } from "@/components/admin/photo-fields";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin/access";
import { saveServiceAction } from "@/server/admin/actions/content";
import { adminMetadata, idFrom } from "@/server/admin/page";
import { getService } from "@/server/admin/services";

export const generateMetadata = adminMetadata("services");

export default async function ServicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Query }) {
  const admin = await requireAdmin();
  const { id: raw } = await params;
  const id = idFrom(raw);
  const service = raw === "new" || !id ? null : await getService(admin, id);
  if (raw !== "new" && !service) notFound();
  const [t, all, text, query] = await Promise.all([getTranslations("Admin.services"), getTranslations("Admin"), texts(), searchParams]);
  return (
    <>
      <ActionNotice query={query} />
      <Link href="/admin/services" className="link">{all("back")}</Link>
      <h1 className="mt-2 mb-8 text-title">{service ? nameIn(service.translations, text.locale) : t("new")}</h1>
      <AdminForm action={saveServiceAction.bind(null, service?.id ?? null)} submit={all("save")}>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field name="price" label={t("price")} inputMode="decimal" defaultValue={service ? String(service.priceSantim / 100) : ""} />
          <Field name="durationMin" label={t("minutes")} hint={t("minutesHint")} inputMode="numeric" defaultValue={String(service?.durationMin ?? 60)} />
          <Field name="sortOrder" label={all("order")} hint={all("orderHint")} inputMode="numeric" defaultValue={String(service?.sortOrder ?? 50)} />
        </div>
        <Check name="isActive" label={t("active")} hint={t("activeHint")} defaultChecked={service?.isActive ?? true} />
        <LanguageFields fields={[{ name: "name", label: t("name") }, { name: "description", label: t("description"), multiline: true }]} rows={service?.translations ?? []} />
        <PhotoFields photo={service?.image} label={t("photo")} />
      </AdminForm>
      {!service && <p className="mt-6 max-w-[40rem] text-mauve">{t("newHint")}</p>}
    </>
  );
}
