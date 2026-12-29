import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/nav";
import { SignOutButton } from "@/components/sign-out-button";
import { requireAdmin } from "@/server/admin/access";

const PAGES = [
  ["calendar", ""], ["bookings", "/bookings"], ["payments", "/payments"], ["clients", "/clients"], ["services", "/services"], ["stylists", "/stylists"],
  ["hours", "/hours"], ["timeOff", "/time-off"], ["gallery", "/gallery"], ["reports", "/reports"], ["settings", "/settings"], ["auditLog", "/audit-log"],
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin(); // every page checks again for itself
  const t = await getTranslations("Admin");
  return (
    <div id="dashboard" className="grid items-start gap-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
      <div className="lg:sticky lg:top-6">
        <AdminNav label={t("navLabel")} items={PAGES.map(([key, path]) => ({ href: `/admin${path}`, text: t(`nav.${key}`) }))} />
        <div className="max-lg:hidden lg:-mt-6 lg:pl-4">
          <SignOutButton />
        </div>
      </div>
      <div className="min-w-0">{children}</div>
      <div className="lg:hidden">
        <SignOutButton />
      </div>
    </div>
  );
}
