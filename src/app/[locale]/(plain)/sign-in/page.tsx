import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { signInAction } from "@/server/auth/actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Auth"))("signIn"), robots: { index: false } };
}

export default async function SignInPage() {
  const t = await getTranslations("Auth");
  return (
    <>
      <h1 className="mb-8 text-title">{t("signIn")}</h1>
      <ActionForm
        action={signInAction}
        submit={t("signIn")}
        fields={[
          { name: "email", label: t("email"), type: "email", autoComplete: "email" },
          { name: "password", label: t("password"), type: "password", autoComplete: "current-password" },
        ]}
      >
        <p className="mt-6">
          <Link href="/forgot-password" className="link">
            {t("forgotPassword")}
          </Link>
        </p>
        <p className="mt-2">
          {t("noAccount")}{" "}
          <Link href="/register" className="link">
            {t("register")}
          </Link>
        </p>
      </ActionForm>
    </>
  );
}
