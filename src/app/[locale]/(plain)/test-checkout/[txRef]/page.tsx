import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { finishTestPayment } from "@/server/payments/mock-actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("TestCheckout"))("title") };
}

async function findCharge(txRef: string) {
  if (getEnv().PAYMENT_MODE !== "mock") notFound();
  return (await getDb().mockCharge.findUnique({ where: { txRef } })) ?? notFound();
}

/** Stands in for Chapa's own payment page. Exists only while the payment mode is "mock". */
export default async function TestCheckoutPage({ params }: { params: Promise<{ txRef: string }> }) {
  const charge = await findCharge((await params).txRef);
  const [t, salon, format] = await Promise.all([getTranslations("TestCheckout"), getTranslations("Salon"), getFormatter()]);
  const open = charge.status === "pending" || charge.status === "failed";
  return (
    <div id="visit-page" className="mx-auto max-w-[34rem] rounded-4xl bg-rose p-6 sm:p-10">
      <h1 className="text-title">{t("title")}</h1>
      <p className="mt-3 font-semibold">{t("body")}</p>
      <p className="mt-6 text-item tabular-nums">{salon("price", { amount: format.number(charge.amountSantim / 100) })}</p>
      {open ? (
        <div className="mt-6 grid gap-3">
          <form action={finishTestPayment.bind(null, charge.txRef, "success")}>
            <button type="submit" className="btn w-full">{t("pay")}</button>
          </form>
          <form action={finishTestPayment.bind(null, charge.txRef, "failed")}>
            <button type="submit" className="btn btn-line w-full">{t("fail")}</button>
          </form>
        </div>
      ) : (
        <p className="mt-6">{t("closed")}</p>
      )}
      <p className="mt-6">
        <a href={charge.returnUrl} className="link">{t("back")}</a>
      </p>
    </div>
  );
}
