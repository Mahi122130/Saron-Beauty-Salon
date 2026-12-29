import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { PASSWORD_MIN } from "@/lib/password";
import { registerAction } from "@/server/auth/actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Auth"))("register"), robots: { index: false } };
}

export default async function RegisterPage() {
  const t = await getTranslations("Auth");
  return (
    <>
      <h1 className="mb-8 text-title">{t("register")}</h1>
      <ActionForm
        action={registerAction}
        submit={t("register")}
        hideWhenDone
        fields={[
          { name: "name", label: t("name"), autoComplete: "name" },
          { name: "email", label: t("email"), type: "email", autoComplete: "email" },
          {
            name: "password",
            label: t("password"),
            type: "password",
            autoComplete: "new-password",
            hint: t("passwordHint", { min: String(PASSWORD_MIN) }),
          },
        ]}
      >
        <p className="mt-6">
          {t("haveAccount")}{" "}
          <Link href="/sign-in" className="link">
            {t("signIn")}
          </Link>
        </p>
      </ActionForm>
    </>
  );
}
