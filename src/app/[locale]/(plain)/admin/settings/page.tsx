import { getTranslations } from "next-intl/server";
import { AdminForm, Check, Field } from "@/components/admin/form";
import { LanguageFields, Section } from "@/components/admin/parts";
import { displayPhone } from "@/lib/phone";
import { requireAdmin } from "@/server/admin/access";
import { saveSettingsAction } from "@/server/admin/actions/content";
import { adminMetadata } from "@/server/admin/page";
import { getSettings } from "@/server/admin/settings";
import { getPaymentProvider } from "@/server/payments/provider";

export const generateMetadata = adminMetadata("settings");

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const [t, all, s] = await Promise.all([getTranslations("Admin.settings"), getTranslations("Admin"), getSettings(admin)]);
  const hours = (minutes: number) => String(Math.round(minutes / 60));
  const number = (name: string, value: string) => <Field name={name} label={t(name as "slotStepMin")} hint={t(`${name}Hint` as "slotStepMinHint")} inputMode="numeric" defaultValue={value} />;
  const provider = getPaymentProvider();
  return (
    <>
      <h1 className="text-title">{all("nav.settings")}</h1>
      <AdminForm action={saveSettingsAction} submit={all("save")}>
        <Section title={t("contact")}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="phone" label={t("phone")} type="tel" defaultValue={displayPhone(s.phone)} />
            <Field name="whatsapp" label={t("whatsapp")} type="tel" defaultValue={displayPhone(s.whatsapp)} />
            <Field name="email" label={t("email")} hint={t("emailHint")} type="email" optional defaultValue={s.email ?? ""} className="sm:col-span-2" />
            <Field name="latitude" label={t("latitude")} hint={t("positionHint")} optional defaultValue={s.latitude === null ? "" : String(s.latitude)} />
            <Field name="longitude" label={t("longitude")} optional defaultValue={s.longitude === null ? "" : String(s.longitude)} />
          </div>
        </Section>
        <Section title={t("texts")}>
          <div className="grid gap-5">
            <LanguageFields fields={[{ name: "address", label: t("address") }, { name: "aboutText", label: t("aboutText"), multiline: true }]} rows={s.texts} />
          </div>
        </Section>
        <Section title={t("rules")} intro={t("rulesIntro")}>
          <div className="grid gap-5 sm:grid-cols-2">
            {number("slotStepMin", String(s.slotStepMin))}
            {number("minNoticeHours", hours(s.minNoticeMin))}
            {number("maxAdvanceDays", String(s.maxAdvanceDays))}
            {number("changeCutoffHours", hours(s.changeCutoffMin))}
          </div>
        </Section>
        <Section title={t("deposits")} intro={t(!provider ? "depositsNoProvider" : provider.isTest ? "depositsTest" : "depositsIntro")}>
          <div className="grid gap-3">
            <Check name="depositsEnabled" label={t("depositsEnabled")} defaultChecked={s.depositsEnabled} />
            <div className="sm:max-w-60">{number("depositPercent", String(s.depositPercent))}</div>
            <Check name="refundBeforeCutoff" label={t("refundBeforeCutoff")} defaultChecked={s.refundBeforeCutoff} />
            <Check name="refundAfterCutoff" label={t("refundAfterCutoff")} defaultChecked={s.refundAfterCutoff} />
            <Check name="refundNoShow" label={t("refundNoShow")} defaultChecked={s.refundNoShow} />
            <p className="text-mauve">{t("salonCancels")}</p>
          </div>
        </Section>
        <Section title={t("privacy")} intro={t("privacyIntro")}>
          <div className="sm:max-w-96">
            <Field name="keepClientsMonths" label={t("keepClientsMonths")} hint={t("keepClientsMonthsHint")} inputMode="numeric" optional defaultValue={s.keepClientsMonths === null ? "" : String(s.keepClientsMonths)} />
          </div>
        </Section>
      </AdminForm>
    </>
  );
}
