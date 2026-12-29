import { getLocale, getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/legal-page";
import { getSiteInfo } from "@/server/content";
import { getDepositOffer } from "@/server/payments/deposits";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Privacy", "/privacy");

export default async function PrivacyPage() {
  const [t, site, deposits] = await Promise.all([getTranslations("Privacy"), getSiteInfo(await getLocale()), getDepositOffer()]);
  return (
    <LegalPage
      title={t("title")}
      sections={[
        { id: "responsible", title: t("title1"), body: t("body1", { address: site?.address ?? "" }) },
        { id: "collected", title: t("title2"), body: t("body2") },
        { id: "not-collected", title: t("title3"), body: t(deposits ? "body3Deposit" : "body3") },
        { id: "cookies", title: t("title4"), body: t("body4") },
        { id: "shared", title: t("title5"), body: t(deposits ? "body5Deposit" : "body5") },
        { id: "kept", title: t("title6"), body: site?.keepClientsMonths ? t("body6Months", { months: String(site.keepClientsMonths) }) : t("body6") },
        { id: "choices", title: t("title7"), body: t("body7") },
      ]}
    />
  );
}
