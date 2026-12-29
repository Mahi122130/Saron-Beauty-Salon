import { getTranslations } from "next-intl/server";
import { AdminForm, Check, Field } from "@/components/admin/form";
import { ActionNotice, Confirm, nameIn, Section, texts, type Query } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { addisDate } from "@/lib/slots";
import { requireAdmin } from "@/server/admin/access";
import { addTimeOffAction, removeTimeOffAction } from "@/server/admin/actions/content";
import { getTimeOff } from "@/server/admin/availability";
import { adminMetadata } from "@/server/admin/page";
import { listStylists } from "@/server/admin/stylists";

export const generateMetadata = adminMetadata("timeOff");

export default async function TimeOffPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const [t, all, affected, text, stylists, periods, query] = await Promise.all([
    getTranslations("Admin.timeOff"),
    getTranslations("Admin"),
    getTranslations("Admin.affected"),
    texts(),
    listStylists(admin),
    getTimeOff(admin),
    searchParams,
  ]);
  const nameOfStylist = (id: string | null) => {
    const stylist = stylists.find((s) => s.id === id);
    return stylist ? nameIn(stylist.translations, text.locale) : t("salon");
  };
  const today = addisDate(new Date());
  return (
    <>
      <ActionNotice query={query} />
      <h1 className="text-title">{all("nav.timeOff")}</h1>
      <Section title={t("coming")}>
        {periods.length === 0 && <p>{t("none")}</p>}
        <ul className="grid gap-4">
          {periods.map((p) => (
            <li key={p.id} className="rounded-4xl bg-blush px-6 py-4">
              <p className="font-semibold">{nameOfStylist(p.stylistId)}</p>
              <p>{t("range", { from: text.when(p.startsAt), to: text.when(p.endsAt) })}</p>
              {p.reason && <p className="text-mauve">{p.reason}</p>}
              {p.visits.length > 0 && (
                <div className="mt-2">
                  <p className="font-semibold text-danger">{t("stillBooked")}</p>
                  <ul>
                    {p.visits.map((v) => (
                      <li key={v.id}>
                        <Link href={`/admin/bookings/${v.id}`} className="link">{`${text.when(v.startsAt)}, ${v.contactName}`}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Confirm label={t("remove")} text={t("removeText")} button={t("removeYes")} action={removeTimeOffAction.bind(null, p.id)} />
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t("add")} intro={t("addIntro")}>
        <AdminForm action={addTimeOffAction} resetWhenDone submit={t("addButton")} affected={{ title: affected("title"), body: affected("timeOff"), confirm: affected("confirm") }}>
          <Field name="who" label={t("who")} options={[{ value: "salon", label: t("salon") }, ...stylists.map((s) => ({ value: s.id, label: nameOfStylist(s.id) }))]} />
          <Check name="allDay" label={t("allDay")} hint={t("allDayHint")} defaultChecked />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field type="date" name="fromDate" label={t("fromDate")} defaultValue={today} />
            <Field type="time" name="fromTime" label={t("fromTime")} defaultValue="09:00" optional />
            <Field type="date" name="toDate" label={t("toDate")} defaultValue={today} />
            <Field type="time" name="toTime" label={t("toTime")} defaultValue="12:00" optional />
          </div>
          <Field name="reason" label={t("reason")} hint={t("reasonHint")} optional />
        </AdminForm>
      </Section>
    </>
  );
}
