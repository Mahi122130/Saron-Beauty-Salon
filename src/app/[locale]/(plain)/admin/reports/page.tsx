import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { Facts, Section, texts, type Query } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { addisDate, addisTime } from "@/lib/slots";
import { requireAdmin } from "@/server/admin/access";
import { adminMetadata } from "@/server/admin/page";
import { getReport, monthAfter } from "@/server/admin/reports";

export const generateMetadata = adminMetadata("reports");

const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/);

/** Amounts with a bar for comparison. The numbers are always written out, so nothing depends on the bar. */
function Bars({ caption, head, rows, price }: { caption: string; head: [string, string]; rows: { name: string; santim: number; more?: string }[]; price: (santim: number) => string }) {
  const most = Math.max(1, ...rows.map((r) => r.santim));
  return (
    <table className="w-full tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-sm text-mauve">
        <tr>
          <th scope="col" className="py-1 pr-4 text-left font-normal">{head[0]}</th>
          <th scope="col" className="py-1 text-right font-normal">{head[1]}</th>
          <td className="w-2/5 max-sm:hidden" />
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name} title={`${r.name}: ${price(r.santim)}`} className="border-t border-rose hover:bg-blush">
            <th scope="row" className="py-2 pr-4 text-left font-normal">
              {r.name}
              {r.more && <span className="block text-sm text-mauve">{r.more}</span>}
            </th>
            <td className="py-2 text-right font-semibold">{price(r.santim)}</td>
            <td aria-hidden className="py-2 pl-4 max-sm:hidden">
              <div style={{ width: `${(r.santim / most) * 100}%` }} className="h-3 rounded-r-sm bg-plum" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const now = addisDate(new Date()).slice(0, 7);
  const chosen = month.safeParse((await searchParams).month).data ?? now;
  const text = await texts();
  const [t, all, pay, report] = await Promise.all([getTranslations("Admin.reports"), getTranslations("Admin"), getTranslations("Admin.payments"), getReport(admin, chosen, text.locale)]);
  const title = (m: string) => new Intl.DateTimeFormat(text.locale, { month: "long", year: "numeric", timeZone: "Africa/Addis_Ababa" }).format(addisTime(`${m}-01`));
  const counted = (rows: { name: string; santim: number; count: number }[]) => rows.map((r) => ({ ...r, more: t("payments", { count: String(r.count) }) }));
  const paidDays = report.days.filter((d) => d.santim > 0);
  return (
    <>
      <h1 className="text-title">{all("nav.reports")}</h1>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6">
        <h2 className="text-item">{title(chosen)}</h2>
        <nav aria-label={t("months")} className="flex flex-wrap gap-x-6">
          <Link href={`/admin/reports?month=${monthAfter(chosen, -1)}`} prefetch={false} className="link">{title(monthAfter(chosen, -1))}</Link>
          {chosen < now && <Link href={`/admin/reports?month=${monthAfter(chosen)}`} prefetch={false} className="link">{title(monthAfter(chosen))}</Link>}
        </nav>
      </div>
      <p className="mt-4 text-mauve">{t("received")}</p>
      <p className="font-serif text-display text-plum">{text.price(report.totalSantim)}</p>
      <p className="mt-2 max-w-[40rem] text-mauve">{t("explain")}</p>
      {report.testsLeftOut > 0 && <p className="mt-2 font-semibold">{t("testsLeftOut", { count: String(report.testsLeftOut) })}</p>}
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Facts
          rows={[
            [t("deposits"), text.price(report.depositSantim)],
            ...report.byMethod.map((m) => [pay(m.name), text.price(m.santim)] as const),
            [t("returned"), text.price(report.refundedSantim)],
          ]}
        />
        <Facts rows={(["COMPLETED", "CONFIRMED", "NO_SHOW", "CANCELLED"] as const).map((s) => [t(s), String(report.visits[s] ?? 0)] as const)} />
      </div>
      {report.totalSantim > 0 && (
        <>
          <Section title={t("byService")}>
            <Bars caption={t("byService")} head={[t("service"), t("amount")]} rows={counted(report.byService)} price={text.price} />
          </Section>
          <Section title={t("byStylist")}>
            <Bars caption={t("byStylist")} head={[t("stylist"), t("amount")]} rows={counted(report.byStylist)} price={text.price} />
          </Section>
          <Section title={t("byDay")} intro={t("byDayIntro")}>
            <Bars caption={t("byDay")} head={[t("day"), t("amount")]} rows={paidDays.map((d) => ({ name: text.day(d.date), santim: d.santim }))} price={text.price} />
          </Section>
        </>
      )}
    </>
  );
}
