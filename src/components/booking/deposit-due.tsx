import { getFormatter, getTranslations } from "next-intl/server";
import { payAction } from "@/server/booking/actions";
import type { Visit } from "@/server/booking/manage";
import { Notice } from "./notice";
import { Refresh } from "./refresh";
import { whenText } from "./visit-details";

/** Shown while a time is held for a deposit that has not arrived yet. */
export async function DepositDue({ visit, token, failed }: { visit: Visit; token: string; failed: boolean }) {
  if (!visit.holdExpiresAt) return null;
  const [t, salon, format, until] = await Promise.all([getTranslations("Deposit"), getTranslations("Salon"), getFormatter(), whenText(visit.holdExpiresAt)]);
  const amount = salon("price", { amount: format.number(visit.deposit.askedSantim / 100) });
  return (
    <section className="mb-8">
      {(failed || visit.deposit.lastFailed) && <Notice>{t(failed ? "startFailed" : "paymentFailed")}</Notice>}
      <p>{t("waitingBody", { time: until.time })}</p>
      <form action={payAction.bind(null, token)} className="mt-5">
        <button type="submit" className="btn max-sm:w-full">{t("payNow", { amount })}</button>
      </form>
      <p className="mt-4 text-sm text-mauve">{t("checking")}</p>
      <Refresh />
    </section>
  );
}
