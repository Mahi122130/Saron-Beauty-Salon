import { getTranslations } from "next-intl/server";
import { ClientRow, SearchBox } from "@/components/admin/client-parts";
import { ActionNotice, Pager, type Query } from "@/components/admin/parts";
import { requireAdmin } from "@/server/admin/access";
import { findClients } from "@/server/admin/clients";
import { adminMetadata, pageNumber, search } from "@/server/admin/page";

export const generateMetadata = adminMetadata("clients");

export default async function ClientsPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const [q, page] = [search.parse(query.q), pageNumber.parse(query.page)];
  const [t, { rows, hasMore }] = await Promise.all([getTranslations("Admin"), findClients(admin, { q, page })]);
  return (
    <>
      <ActionNotice query={query} />
      <h1 className="text-title">{t("nav.clients")}</h1>
      <SearchBox q={q} className="mt-6" />
      {rows.length === 0 && <p className="mt-8">{t("nothingFound")}</p>}
      <ul className="mt-6">
        {rows.map((c) => <ClientRow key={c.id} client={c} href={`/admin/clients/${c.id}`} />)}
      </ul>
      <Pager page={page} hasMore={hasMore} path="/admin/clients" query={{ q }} />
    </>
  );
}
