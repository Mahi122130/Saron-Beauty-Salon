import { getTranslations } from "next-intl/server";
import type { Payment } from "@/generated/prisma/client";
import { refundAction, refundByHandAction } from "@/server/admin/actions/bookings";
import { refundStep } from "@/server/admin/payments";
import { Confirm } from "./parts";

const REASONS = ["SALON_CANCELLED", "CANCELLED_IN_TIME", "NO_SHOW", "BOOKING_NOT_ACTIVE", "PAID_TWICE", "MISMATCH"] as const;

/** Why this money has to go back, and the steps that are safe now. */
export async function RefundSteps({ payment, place }: { payment: Payment; place: "booking" | "payments" }) {
  const step = refundStep(payment);
  if (!step) return null;
  const t = await getTranslations("Admin.refund");
  const reason = REASONS.find((r) => r === payment.refundReason);
  return (
    <div className="mt-3 max-w-[40rem]">
      {reason && <p>{t(reason)}</p>}
      {(payment.refundError === "REFUSED" || payment.refundError === "REVERSED") && <p className="mt-2 font-semibold text-danger">{t(payment.refundError)}</p>}
      <p className="mt-2">{t(step)}</p>
      <div className="mt-2 flex flex-wrap gap-x-8">
        {step === "ask" && <Confirm label={t("askLabel")} text={t("askText")} button={t("askButton")} action={refundAction.bind(null, payment.id, false, place)} />}
        {step === "unconfirmed" && <Confirm label={t("againLabel")} text={t("againText")} button={t("askButton")} action={refundAction.bind(null, payment.id, true, place)} />}
        {step !== "waiting" && <Confirm label={t("handLabel")} text={t("handText")} button={t("handButton")} action={refundByHandAction.bind(null, payment.id, place)} />}
      </div>
    </div>
  );
}
