import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Facts, texts } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { displayPhone } from "@/lib/phone";
import { requireAdmin } from "@/server/admin/access";
import { mergeAction } from "@/server/admin/actions/clients";
import { getClient } from "@/server/admin/clients";
import { adminMetadata, idFrom } from "@/server/admin/page";

export const generateMetadata = adminMetadata("clients");

/** Shows both records side by side before anything is joined. */
export default async function MergePage({ params }: { params: Promise<{ id: string; other: string }> }) {
  const admin = await requireAdmin();
  const { id, other } = await params;
  const [keepId, otherId] = [idFrom(id), idFrom(other)];
  const [keep, gone] = [keepId && (await getClient(admin, keepId)), otherId && (await getClient(admin, otherId))];
  if (!keep || !gone || keep.id === gone.id || keep.mergedIntoId || gone.mergedIntoId) notFound();
  const [t, all, auth, text] = await Promise.all([getTranslations("Admin.clients"), getTranslations("Admin"), getTranslations("Auth"), texts()]);
  const facts = (c: typeof keep) => (
    <Facts
      rows={[
        [auth("name"), c.name],
        [all("bookings.phone"), c.phone ? displayPhone(c.phone) : "-"],
        [auth("email"), c.email ?? "-"],
        [t("account"), c.user ? t("yes") : t("no")],
        [t("visits"), String(c.bookings.length)],
        [t("added"), text.date(c.createdAt)],
      ]}
    />
  );
  return (
    <>
      <h1 className="text-title">{t("mergeAsk")}</h1>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 text-item">{t("keep")}</h2>
          {facts(keep)}
        </section>
        <section>
          <h2 className="mb-3 text-item">{t("goes")}</h2>
          {facts(gone)}
        </section>
      </div>
      <p className="mt-6 max-w-[40rem]">{gone.user ? t(keep.user ? "bothAccounts" : "otherHasAccount") : t("mergeText")}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!gone.user && (
          <form action={mergeAction.bind(null, keep.id, gone.id)}>
            <button type="submit" className="btn">{t("mergeYes")}</button>
          </form>
        )}
        <Link href={`/admin/clients/${gone.id}/merge/${keep.id}`} className="btn btn-line">
          {t("swap")}
        </Link>
        <Link href={`/admin/clients/${keep.id}`} className="link">{t("notNow")}</Link>
      </div>
    </>
  );
}
