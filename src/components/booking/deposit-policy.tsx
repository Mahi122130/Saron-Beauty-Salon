import { getTranslations } from "next-intl/server";
import type { DepositTerms } from "@/lib/deposit";

/** When a deposit goes back, in the words of the terms that will be saved with the visit. */
export async function DepositPolicy({ terms, className = "" }: { terms: DepositTerms; className?: string }) {
  const t = await getTranslations("Deposit");
  const hours = String(Math.round((terms.changeCutoffMin / 60) * 10) / 10);
  return (
    <section className={className}>
      <h2 className="font-sans font-semibold">{t("policyTitle")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>{t(terms.refundBeforeCutoff ? "beforeYes" : "beforeNo", { hours })}</li>
        <li>{t(terms.refundAfterCutoff ? "afterYes" : "afterNo")}</li>
        <li>{t(terms.refundNoShow ? "noShowYes" : "noShowNo")}</li>
        <li>{t("salonCancels")}</li>
      </ul>
    </section>
  );
}
