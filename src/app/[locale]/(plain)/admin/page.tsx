import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignOutButton } from "@/components/sign-out-button";
import { requireRole } from "@/server/auth/session";
import { getAdminSummary } from "@/server/admin";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Admin"))("title"), robots: { index: false } };
}

export default async function AdminPage() {
  const user = await requireRole("ADMIN");
  const [t, summary] = await Promise.all([getTranslations("Admin"), getAdminSummary()]);
  const rows = [
    [t("activeServices"), summary.services],
    [t("activeStylists"), summary.stylists],
    [t("textsToReview"), summary.textsToReview],
  ] as const;
  return (
    <>
      <h1 className="text-title">{t("title")}</h1>
      <p className="mt-4">{t("greeting", { name: user.name })}</p>
      <h2 className="mt-12 text-2xl">{t("summary")}</h2>
      <dl className="mt-4 max-w-xl divide-y divide-sand border-y border-sand">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 py-3">
            <dt>{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <SignOutButton />
    </>
  );
}
