import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AdminForm, Check, Field } from "@/components/admin/form";
import { ActionNotice, Confirm, LanguageFields, nameIn, Section, texts, WeekFields, type Query } from "@/components/admin/parts";
import { PhotoFields } from "@/components/admin/photo-fields";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin/access";
import { createAccountAction, removeAccountAction, saveStylistAction } from "@/server/admin/actions/content";
import { adminMetadata, idFrom } from "@/server/admin/page";
import { listServices } from "@/server/admin/services";
import { getStylist } from "@/server/admin/stylists";
import { getDb } from "@/server/db";

export const generateMetadata = adminMetadata("stylists");

export default async function StylistPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Query }) {
  const admin = await requireAdmin();
  const { id: raw } = await params;
  const id = idFrom(raw);
  const stylist = raw === "new" || !id ? null : await getStylist(admin, id);
  if (raw !== "new" && !stylist) notFound();
  const [t, all, affected, auth, text, services, salonHours, query] = await Promise.all([
    getTranslations("Admin.stylists"),
    getTranslations("Admin"),
    getTranslations("Admin.affected"),
    getTranslations("Auth"),
    texts(),
    listServices(admin),
    getDb().businessHours.findMany(),
    searchParams,
  ]);
  const hours = stylist ? stylist.hours : salonHours.map((h) => ({ weekday: h.weekday, startMin: h.openMin, endMin: h.closeMin }));
  return (
    <>
      <ActionNotice query={query} />
      <Link href="/admin/stylists" className="link">{all("back")}</Link>
      <h1 className="mt-2 mb-8 text-title">{stylist ? nameIn(stylist.translations, text.locale) : t("new")}</h1>
      <AdminForm
        action={saveStylistAction.bind(null, stylist?.id ?? null)}
        submit={all("save")}
        affected={{ title: affected("title"), body: affected("stylist"), confirm: affected("confirm") }}
      >
        <Check name="isActive" label={t("active")} hint={t("activeHint")} defaultChecked={stylist?.isActive ?? true} />
        <LanguageFields fields={[{ name: "name", label: t("name") }, { name: "bio", label: t("bio"), multiline: true }]} rows={stylist?.translations ?? []} />
        <PhotoFields photo={stylist?.photo} label={t("photo")} />
        <fieldset>
          <legend className="font-serif text-item">{t("offers")}</legend>
          <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
            {services.map((s) => (
              <Check key={s.id} name="services" value={s.id} label={nameIn(s.translations, text.locale)} defaultChecked={stylist?.services.some((o) => o.serviceId === s.id)} />
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3">
          <h2 className="text-item">{t("hours")}</h2>
          <p className="text-mauve">{t("hoursHint")}</p>
          <WeekFields parts={hours} breaks />
        </div>
        <Field name="sortOrder" label={all("order")} hint={all("orderHint")} inputMode="numeric" defaultValue={String(stylist?.sortOrder ?? 50)} className="sm:max-w-60" />
      </AdminForm>
      {stylist && (
        <Section title={t("signIn")} intro={stylist.user ? t("signInAs", { email: stylist.user.email }) : t("signInIntro")}>
          {stylist.user ? (
            <Confirm label={t("accountRemove")} text={t("accountRemoveText")} button={t("accountRemoveYes")} action={removeAccountAction.bind(null, stylist.id)} />
          ) : (
            <AdminForm action={createAccountAction.bind(null, stylist.id)} submit={t("accountCreate")} quiet>
              <Field name="accountEmail" label={auth("email")} type="email" className="sm:max-w-96" />
            </AdminForm>
          )}
        </Section>
      )}
    </>
  );
}
