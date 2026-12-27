import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/form";
import { SignOutButton } from "@/components/sign-out-button";
import { redirect } from "@/i18n/navigation";
import { getDb } from "@/server/db";
import { saveContactDetailsAction } from "@/server/auth/actions";
import { requireRole } from "@/server/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Account"))("title"), robots: { index: false } };
}

export default async function AccountPage() {
  const user = await requireRole("CLIENT", "STYLIST", "ADMIN");
  const locale = await getLocale();
  if (user.role === "ADMIN") redirect({ href: "/admin", locale });
  if (user.role === "STYLIST") redirect({ href: "/stylist", locale });

  const [t, auth, client] = await Promise.all([
    getTranslations("Account"),
    getTranslations("Auth"),
    getDb().client.findUnique({ where: { userId: user.id }, select: { phone: true } }),
  ]);
  return (
    <>
      <h1 className="text-title">{t("title")}</h1>
      <p className="mt-4 text-mauve">{t("signedInAs", { email: user.email })}</p>
      <h2 className="mt-12 text-2xl">{t("detailsTitle")}</h2>
      <p className="mt-2 mb-6">{t("detailsIntro")}</p>
      <ActionForm
        action={saveContactDetailsAction}
        submit={t("save")}
        fields={[
          { name: "name", label: auth("name"), autoComplete: "name", defaultValue: user.name },
          {
            name: "phone",
            label: t("phone"),
            type: "tel",
            inputMode: "tel",
            autoComplete: "tel",
            defaultValue: client?.phone ?? "",
          },
          {
            name: "locale",
            label: t("emailLanguage"),
            defaultValue: user.locale,
            options: [
              { value: "en", label: "English" },
              { value: "am", label: "አማርኛ" },
              { value: "om", label: "Afaan Oromoo" },
            ],
          },
        ]}
      />
      <SignOutButton />
    </>
  );
}
