import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { addisNow } from "@/lib/opening";
import { dateText, timeText } from "@/lib/time-text";
import type { Visit } from "@/server/booking/manage";

/** The moment of a visit as date and time, in the form each language uses. */
export async function whenText(time: Date) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("Salon")]);
  return { date: dateText(locale, time, t), time: timeText(locale, addisNow(time).minutes, t) };
}

export async function VisitDetails({ visit }: { visit: Visit }) {
  const [t, book, salon, deposit, format, when] = await Promise.all([
    getTranslations("Visit"),
    getTranslations("Book"),
    getTranslations("Salon"),
    getTranslations("Deposit"),
    getFormatter(),
    whenText(visit.startsAt),
  ]);
  const price = (santim: number) => salon("price", { amount: format.number(santim / 100) });
  const { paidSantim, refundDueSantim, refundedSantim } = visit.deposit;
  const rows = [
    [t("status"), t(visit.status)],
    [book("service"), visit.serviceName],
    [book("date"), when.date],
    [book("time"), when.time],
    [book("stylist"), visit.stylistName],
    [salon("timeLabel"), salon("duration", { minutes: String(visit.durationMin) })],
    [salon("priceLabel"), price(visit.priceSantim)],
    ...(paidSantim > 0 ? [[deposit("paid"), price(paidSantim)]] : []),
    ...(paidSantim > 0 && visit.status === "CONFIRMED" ? [[deposit("rest"), price(visit.priceSantim - paidSantim)]] : []),
    ...(refundDueSantim > 0 ? [[deposit("refundDue"), price(refundDueSantim)]] : []),
    ...(refundedSantim > 0 ? [[deposit("refunded"), price(refundedSantim)]] : []),
    [t("name"), visit.contactName],
    [t("reference"), visit.reference],
  ] as [string, string][];
  return (
    <dl className="rounded-4xl bg-blush px-6 py-3 tabular-nums sm:px-8">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-6 border-t border-rose py-3 first:border-t-0">
          <dt className="text-mauve">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
