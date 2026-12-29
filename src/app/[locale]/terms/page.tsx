import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { LegalPage } from "@/components/legal-page";
import { photos } from "@/content/photos";
import { getBookingRules } from "@/server/content";
import { getDepositOffer } from "@/server/payments/deposits";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Terms", "/terms");

export default async function TermsPage() {
  const [t, rules, deposits] = await Promise.all([getTranslations("Terms"), getBookingRules(), getDepositOffer()]);
  const credit = (href: string) =>
    function CreditLink(text: ReactNode) {
      return (
        <a href={href} className="text-plum underline underline-offset-4">
          {text}
        </a>
      );
    };
  const { source, license } = photos.interior;
  return (
    <LegalPage
      title={t("title")}
      sections={[
        { id: "booking", title: t("title1"), body: t("body1") },
        { id: "prices", title: t("title2"), body: t("body2") },
        ...(rules
          ? [{ id: "changes", title: t("title3"), body: t("body3", { hours: String(Math.round((rules.changeCutoffMin / 60) * 10) / 10) }) }]
          : []),
        { id: "late", title: t("title4"), body: t("body4") },
        { id: "paying", title: t("title5"), body: t(deposits ? "body5Deposit" : "body5") },
        { id: "account", title: t("title6"), body: t("body6") },
        {
          id: "photos",
          title: t("title7"),
          body: (
            <>
              {t("body7")} {t.rich("photoCredit", { photo: credit(source), license: credit(license) })}
            </>
          ),
        },
        { id: "law", title: t("title8"), body: t("body8") },
      ]}
    />
  );
}
