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
      <h1 className="text-title">{t("signIn")}</h1>
      <p className="mt-2 mb-8 text-lead">{t("welcomeBack")}</p>
      <ActionForm
        action={signInAction}
        submit={t("signIn")}
        fields={[
          { name: "email", label: t("email"), type: "email", autoComplete: "email" },
          { name: "password", label: t("password"), type: "password", autoComplete: "current-password" },
        ]}
      >
        <p className="mt-4 text-center">
          <Link href="/forgot-password" className="link">
            {t("forgotPassword")}
          </Link>
        </p>
        <div className="mt-6 grid gap-3 border-t border-rose pt-6 text-center">
          <p>{t("noAccount")}</p>
          <Link href="/register" className="btn btn-line">
            {t("register")}
          </Link>
        </div>
      </ActionForm>
    </>
  );
}
