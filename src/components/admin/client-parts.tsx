import { getTranslations } from "next-intl/server";
import { displayPhone } from "@/lib/phone";
import type { findClients } from "@/server/admin/clients";
import { Badge, Row } from "./parts";

export type ClientSummary = Awaited<ReturnType<typeof findClients>>["rows"][number];

export async function ClientRow({ client, href }: { client: ClientSummary; href: string }) {
  const t = await getTranslations("Admin.clients");
  return (
    <Row href={href} title={client.name} badge={client.userId && <Badge>{t("hasAccount")}</Badge>}>
      <p>{[client.phone && displayPhone(client.phone), client.email, t("visitCount", { count: String(client._count.bookings) })].filter(Boolean).join(" · ")}</p>
    </Row>
  );
}

export async function SearchBox({ q, className = "" }: { q?: string; className?: string }) {
  const t = await getTranslations("Admin");
  return (
    <form role="search" className={`flex flex-wrap items-end gap-3 ${className}`}>
      <label className="grid min-w-0 grow basis-60 gap-1.5 text-sm font-semibold">
        {t("clients.search")}
        <input type="search" name="q" defaultValue={q} className="field" />
      </label>
      <button type="submit" className="btn btn-line">{t("show")}</button>
    </form>
  );
}
