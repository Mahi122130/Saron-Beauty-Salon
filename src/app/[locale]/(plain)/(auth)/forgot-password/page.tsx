import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/form";
import { forgotPasswordAction } from "@/server/auth/actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Auth"))("forgotTitle"), robots: { index: false } };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations("Auth");
  return (
    <>
      <h1 className="text-title">{t("forgotTitle")}</h1>
      <p className="mt-4 mb-8 max-w-prose">{t("forgotIntro")}</p>
      <ActionForm
        action={forgotPasswordAction}
        submit={t("sendLink")}
        hideWhenDone
        fields={[{ name: "email", label: t("email"), type: "email", autoComplete: "email" }]}
      />
    </>
  );
}
