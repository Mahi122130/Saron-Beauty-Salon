import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { PASSWORD_MIN } from "@/lib/password";
import { resetPasswordAction } from "@/server/auth/actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Auth"))("resetTitle"), robots: { index: false } };
}

export default async function ResetPasswordPage({ searchParams }: PageProps<"/[locale]/reset-password">) {
  const t = await getTranslations("Auth");
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <>
        <h1 className="text-title">{t("verifyFailedTitle")}</h1>
        <Link href="/forgot-password" className="btn mt-8">
          {t("requestNewLink")}
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-8 text-title">{t("resetTitle")}</h1>
      <ActionForm
        action={resetPasswordAction}
        submit={t("savePassword")}
        hidden={{ token }}
        hideWhenDone
        fields={[
          {
            name: "password",
            label: t("newPassword"),
            type: "password",
            autoComplete: "new-password",
            hint: t("passwordHint", { min: String(PASSWORD_MIN) }),
          },
        ]}
      >
        <p className="mt-6 flex flex-wrap gap-x-6">
          <Link href="/sign-in" className="link">
            {t("signIn")}
          </Link>
          <Link href="/forgot-password" className="link">
            {t("requestNewLink")}
          </Link>
        </p>
      </ActionForm>
    </>
  );
}
