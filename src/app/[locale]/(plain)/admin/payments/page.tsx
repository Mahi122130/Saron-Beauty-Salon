import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { ActionNotice, Badge, Pager, PaymentBadge, Row, Section, texts, type Query } from "@/components/admin/parts";
import { RefundSteps } from "@/components/admin/refund";
import { PaymentStatus } from "@/generated/prisma/enums";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin/access";
import { adminMetadata, pageNumber } from "@/server/admin/page";
import { findPayments, findRefundsDue } from "@/server/admin/payments";

export const generateMetadata = adminMetadata("payments");

const filters = z.object({ status: z.enum(PaymentStatus).optional().catch(undefined), page: pageNumber });

export default async function PaymentsPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const { status, page } = filters.parse(query);
  const [t, all, text, due, { rows, hasMore }] = await Promise.all([
    getTranslations("Admin.payments"),
    getTranslations("Admin"),
    texts(),
    findRefundsDue(admin),
    findPayments(admin, { status, page }),
  ]);
  return (
    <>
      <ActionNotice query={query} />
      <h1 className="text-title">{all("nav.payments")}</h1>
      <Section title={t("dueTitle")} intro={t("dueIntro")}>
        {due.length === 0 && <p>{t("dueNone")}</p>}
        <ul className="grid gap-4">
          {due.map((p) => (
            <li key={p.id} className="rounded-4xl bg-blush p-6">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-serif text-item tabular-nums">{text.price(p.amountSantim)}</span>
                {p.isTest && <Badge>{t("test")}</Badge>}
              </div>
              <Link href={`/admin/bookings/${p.booking.id}`} className="link">{`${p.booking.contactName}, ${text.when(p.booking.startsAt)}`}</Link>
              <RefundSteps payment={p} place="payments" />
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t("listTitle")}>
        <form className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5 text-sm font-semibold">
            {t("status")}
            <select name="status" defaultValue={status ?? ""} className="field">
              <option value="">{t("allReal")}</option>
              {Object.values(PaymentStatus).map((s) => <option key={s} value={s}>{t(s)}</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-line">{all("show")}</button>
        </form>
        {rows.length === 0 && <p className="mt-6">{all("nothingFound")}</p>}
        <ul className="mt-4">
          {rows.map((p) => (
            <Row key={p.id} href={`/admin/bookings/${p.booking.id}#payments`} title={`${text.price(p.amountSantim)}, ${p.booking.contactName}`} badge={<PaymentBadge status={p.status} />}>
              <p>{[t(p.purpose), p.salonMethod && t(p.salonMethod), text.when(p.paidAt ?? p.createdAt), p.isTest && t("test")].filter(Boolean).join(" · ")}</p>
            </Row>
          ))}
        </ul>
        <Pager page={page} hasMore={hasMore} path="/admin/payments" query={{ status }} />
      </Section>
    </>
  );
}
