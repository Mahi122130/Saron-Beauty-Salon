import { getTranslations } from "next-intl/server";
import { AdminForm } from "@/components/admin/form";
import { WeekFields } from "@/components/admin/parts";
import { requireAdmin } from "@/server/admin/access";
import { saveHoursAction } from "@/server/admin/actions/content";
import { adminMetadata } from "@/server/admin/page";
import { getDb } from "@/server/db";

export const generateMetadata = adminMetadata("hours");

export default async function HoursPage() {
  await requireAdmin();
  const [t, all, affected, hours] = await Promise.all([getTranslations("Admin.hours"), getTranslations("Admin"), getTranslations("Admin.affected"), getDb().businessHours.findMany()]);
  return (
    <>
      <h1 className="text-title">{all("nav.hours")}</h1>
      <p className="mt-3 mb-8 max-w-[40rem] text-mauve">{t("intro")}</p>
      <AdminForm action={saveHoursAction} submit={all("save")} affected={{ title: affected("title"), body: affected("hours"), confirm: affected("confirm") }}>
        <WeekFields parts={hours.map((h) => ({ weekday: h.weekday, startMin: h.openMin, endMin: h.closeMin }))} />
      </AdminForm>
    </>
  );
}
