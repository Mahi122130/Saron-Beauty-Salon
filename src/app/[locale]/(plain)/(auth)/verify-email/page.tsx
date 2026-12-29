import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Auth"))("email"), robots: { index: false } };
}

/** Better Auth checks the link first, then sends the visitor here, with `error` if it failed. */
export default async function VerifyEmailPage({ searchParams }: PageProps<"/[locale]/verify-email">) {
  const t = await getTranslations("Auth");
  const failed = (await searchParams).error !== undefined;
  return (
    <>
      <h1 className="text-title">{failed ? t("verifyFailedTitle") : t("verifiedTitle")}</h1>
      <p className="mt-4 max-w-prose">{failed ? t("verifyFailedBody") : t("verifiedBody")}</p>
      <Link href="/sign-in" className="btn mt-8">
        {t("signIn")}
      </Link>
    </>
  );
}
