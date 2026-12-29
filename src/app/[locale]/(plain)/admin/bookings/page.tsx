import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { nameIn, nameOf, Pager, Row, texts, VisitBadge, type Query } from "@/components/admin/parts";
import { BookingStatus } from "@/generated/prisma/enums";
import { Link } from "@/i18n/navigation";
import { displayPhone } from "@/lib/phone";
import { requireAdmin } from "@/server/admin/access";
import { findBookings } from "@/server/admin/bookings";
import { adminMetadata, pageNumber, search } from "@/server/admin/page";
import { listStylists } from "@/server/admin/stylists";
import { date, slug } from "@/server/booking/params";

export const generateMetadata = adminMetadata("bookings");

const filters = z.object({
  q: search,
  status: z.enum(BookingStatus).optional().catch(undefined),
  stylist: slug.optional().catch(undefined),
  from: date.optional().catch(undefined),
  to: date.optional().catch(undefined),
  failed: z.literal("1").optional().catch(undefined),
  page: pageNumber,
});

export default async function BookingsPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const { page, ...filter } = filters.parse(await searchParams);
  const [t, visit, text, stylists, { rows, hasMore }] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Visit"),
    texts(),
    listStylists(admin),
    findBookings(admin, { ...filter, failed: filter.failed === "1", page }),
  ]);
  const box = "grid gap-1.5 text-sm font-semibold";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">{t("nav.bookings")}</h1>
        <Link href="/book" className="btn">{t("bookings.new")}</Link>
      </div>
      <form role="search" className="mt-6 grid items-end gap-4 rounded-4xl bg-blush p-5 sm:grid-cols-2 xl:grid-cols-3">
        <label className={`${box} sm:col-span-2 xl:col-span-1`}>
          {t("bookings.search")}
          <input type="search" name="q" defaultValue={filter.q} className="field" />
        </label>
        <label className={box}>
          {t("bookings.status")}
          <select name="status" defaultValue={filter.status ?? ""} className="field">
            <option value="">{t("all")}</option>
            {Object.values(BookingStatus).map((s) => <option key={s} value={s}>{visit(s)}</option>)}
          </select>
        </label>
        <label className={box}>
          {t("bookings.stylist")}
          <select name="stylist" defaultValue={filter.stylist ?? ""} className="field">
            <option value="">{t("all")}</option>
            {stylists.map((s) => <option key={s.id} value={s.slug}>{nameIn(s.translations, text.locale)}</option>)}
          </select>
        </label>
        <label className={box}>
          {t("bookings.from")}
          <input type="date" name="from" defaultValue={filter.from} className="field" />
        </label>
        <label className={box}>
          {t("bookings.to")}
          <input type="date" name="to" defaultValue={filter.to} className="field" />
        </label>
        <button type="submit" className="btn">{t("show")}</button>
      </form>
      {filter.failed && <p className="mt-6 font-semibold">{t("bookings.failedOnly")}</p>}
      {rows.length === 0 && <p className="mt-8">{t("nothingFound")}</p>}
      <ul className="mt-6">
        {rows.map((b) => (
          <Row key={b.id} href={`/admin/bookings/${b.id}`} title={text.when(b.startsAt)} badge={<VisitBadge status={b.status} />}>
            <p>{[b.contactName, nameOf(b.serviceNames, text.locale), nameIn(b.stylist.translations, text.locale)].join(" · ")}</p>
            <p>{[b.contactPhone && displayPhone(b.contactPhone), b.reference].filter(Boolean).join(" · ")}</p>
          </Row>
        ))}
      </ul>
      <Pager page={page} hasMore={hasMore} path="/admin/bookings" query={filter} />
    </>
  );
}
