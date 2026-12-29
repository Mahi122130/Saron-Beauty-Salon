import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ClientRow, SearchBox } from "@/components/admin/client-parts";
import { AdminForm, Field } from "@/components/admin/form";
import { ActionNotice, Confirm, LANGUAGES, nameOf, Row, Section, texts, VisitBadge, type Query } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { displayPhone } from "@/lib/phone";
import { requireAdmin } from "@/server/admin/access";
import { eraseClientAction, saveClientAction } from "@/server/admin/actions/clients";
import { findClients, getClient } from "@/server/admin/clients";
import { adminMetadata, idFrom, search } from "@/server/admin/page";

export const generateMetadata = adminMetadata("clients");

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Query }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const id = idFrom((await params).id);
  const client = id && (await getClient(admin, id));
  if (!client) notFound();
  const q = search.parse(query.q);
  const [t, text, auth, account, found] = await Promise.all([
    getTranslations("Admin.clients"),
    texts(),
    getTranslations("Auth"),
    getTranslations("Account"),
    q ? findClients(admin, { q, not: client.id }) : null,
  ]);
  const others = found?.rows ?? client.samePhone;
  return (
    <>
      <ActionNotice query={query} />
      <Link href="/admin/clients" className="link">{t("back")}</Link>
      <h1 className="mt-2 text-title">{client.name}</h1>
      <p className="mt-2 text-mauve">
        {[client.user ? t("accountOf", { email: client.user.email }) : t("guest"), t("since", { when: text.date(client.createdAt) })].join(" ")}
      </p>
      {client.anonymizedAt ? (
        <p className="mt-6">{t("wasErased", { when: text.date(client.anonymizedAt) })}</p>
      ) : client.mergedIntoId ? (
        <p className="mt-6">
          {t("wasMerged")} <Link href={`/admin/clients/${client.mergedIntoId}`} className="link">{t("openKept")}</Link>
        </p>
      ) : (
        <>
          <Section title={t("details")} intro={t("detailsIntro")}>
            <AdminForm action={saveClientAction.bind(null, client.id)} submit={account("save")}>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field name="name" label={auth("name")} defaultValue={client.name} />
                <Field name="phone" label={account("phone")} type="tel" inputMode="tel" defaultValue={client.phone ? displayPhone(client.phone) : ""} />
                {!client.user && <Field name="email" label={auth("email")} type="email" optional defaultValue={client.email ?? ""} />}
                <Field name="locale" label={account("emailLanguage")} defaultValue={client.locale} options={routing.locales.map((l) => ({ value: l, label: LANGUAGES[l] }))} />
              </div>
              <Field name="notes" label={t("notes")} hint={t("notesHint")} multiline optional defaultValue={client.notes ?? ""} />
            </AdminForm>
          </Section>
          <Section title={t("mergeTitle")} intro={t("mergeIntro")}>
            {!q && client.samePhone.length > 0 && <p className="font-semibold">{t("samePhone")}</p>}
            {others.length > 0 && (
              <ul className="mb-6">
                {others.map((c) => <ClientRow key={c.id} client={c} href={`/admin/clients/${client.id}/merge/${c.id}`} />)}
              </ul>
            )}
            {q && others.length === 0 && <p className="mb-6">{t("nobody")}</p>}
            <SearchBox q={q} />
          </Section>
        </>
      )}
      <Section title={t("visits")}>
        {client.bookings.length === 0 && <p>{t("noVisits")}</p>}
        <ul>
          {client.bookings.map((b) => (
            <Row key={b.id} href={`/admin/bookings/${b.id}`} title={text.when(b.startsAt)} badge={<VisitBadge status={b.status} />}>
              <p>{[nameOf(b.serviceNames, text.locale), b.contactName !== client.name && b.contactName].filter(Boolean).join(" · ")}</p>
            </Row>
          ))}
        </ul>
      </Section>
      {!client.anonymizedAt && !client.mergedIntoId && (
        <Section title={t("eraseTitle")} intro={t("eraseIntro")}>
          <Confirm label={t("eraseLabel")} text={t("eraseText")} button={t("eraseYes")} action={eraseClientAction.bind(null, client.id)} />
        </Section>
      )}
      {!client.anonymizedAt && client.mergedFrom.length > 0 && (
        <Section title={t("mergedFrom")}>
          <ul>
            {client.mergedFrom.map((m) => <li key={m.id} className="py-1">{`${m.name}, ${text.date(m.mergedAt!)}`}</li>)}
          </ul>
        </Section>
      )}
    </>
  );
}
