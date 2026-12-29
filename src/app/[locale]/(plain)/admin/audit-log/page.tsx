import { getTranslations } from "next-intl/server";
import { Pager, texts, type Query } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin/access";
import { getAuditLog } from "@/server/admin/audit";
import { adminMetadata, pageNumber } from "@/server/admin/page";

export const generateMetadata = adminMetadata("auditLog");

const PAGES: Record<string, string | undefined> = { Booking: "bookings", Client: "clients", Service: "services", Stylist: "stylists" };

export default async function AuditLogPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const page = pageNumber.parse((await searchParams).page);
  const [t, all, visit, text, { rows, hasMore }] = await Promise.all([
    getTranslations("Admin.audit"),
    getTranslations("Admin"),
    getTranslations("Visit"),
    texts(),
    getAuditLog(admin, page),
  ]);
  const show = (name: string, value: unknown): string => {
    if (value === null || value === undefined) return t("empty");
    if (typeof value === "boolean") return t(value ? "on" : "off");
    if (name.endsWith("Santim")) return text.price(Number(value));
    if (name === "startsAt" || name === "endsAt") return text.when(new Date(String(value)));
    if (name === "status" && visit.has(String(value) as "CONFIRMED")) return visit(String(value) as "CONFIRMED");
    return String(value);
  };
  /** Only fields with a name in the messages are shown; the rest is for whoever reads the database. */
  const details = (changes: unknown) =>
    Object.entries((changes ?? {}) as Record<string, unknown>).flatMap(([name, value]) => {
      const key = `field.${name}` as "field.name";
      if (!t.has(key)) return [];
      if (!Array.isArray(value)) return [t(key)];
      const [from, to] = value as [unknown, unknown];
      return [t("change", { field: t(key), from: show(name, from), to: show(name, to) })];
    });
  return (
    <>
      <h1 className="text-title">{all("nav.auditLog")}</h1>
      <p className="mt-3 max-w-[40rem] text-mauve">{t("intro")}</p>
      {rows.length === 0 && <p className="mt-8">{all("nothingFound")}</p>}
      <ul className="mt-6">
        {rows.map((row) => {
          const key = `action.${row.action}` as "action.booking.cancel";
          const target = PAGES[row.entity];
          return (
            <li key={row.id} className="border-t border-rose py-4 first:border-t-0">
              <p className="font-semibold">{t.has(key) ? t(key) : row.action}</p>
              <p className="text-mauve">{[text.when(row.createdAt), row.actor?.name ?? t("nobody")].join(" · ")}</p>
              {details(row.changes).map((line) => <p key={line}>{line}</p>)}
              {target && row.entityId && <Link href={`/admin/${target}/${row.entityId}`} prefetch={false} className="link">{t("open")}</Link>}
            </li>
          );
        })}
      </ul>
      <Pager page={page} hasMore={hasMore} path="/admin/audit-log" query={{}} />
    </>
  );
}
