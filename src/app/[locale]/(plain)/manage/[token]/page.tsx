import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { DepositDue } from "@/components/booking/deposit-due";
import { InvalidLink } from "@/components/booking/invalid-link";
import { Notice } from "@/components/booking/notice";
import { VisitDetails, whenText } from "@/components/booking/visit-details";
import { ContactButtons } from "@/components/contact-buttons";
import { Link } from "@/i18n/navigation";
import { cancelAction } from "@/server/booking/actions";
import { openPaidVisit } from "@/server/booking/manage";
import { choices, visitorWithin } from "@/server/booking/params";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Visit"))("title") };
}

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ManagePage({ params, searchParams }: Props) {
  const [{ token }, query, locale, t, book] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("Visit"),
    getTranslations("Book"),
  ]);
  if (!(await visitorWithin("manage"))) return <p id="visit-page">{book("tooMany")}</p>;
  const visit = await openPaidVisit(token, locale);
  if (!visit) return <InvalidLink />;
  const { notice } = choices.parse(query);
  const [until, deposit, salon, format] = await Promise.all([whenText(visit.changeUntil), getTranslations("Deposit"), getTranslations("Salon"), getFormatter()]);
  const paid = salon("price", { amount: format.number(visit.deposit.paidSantim / 100) });
  return (
    <div id="visit-page" className="mx-auto max-w-[40rem]">
      {notice === "moved" && visit.status === "CONFIRMED" && <Notice good>{t("moved")}</Notice>}
      <h1 className="mb-7 text-title">{t("title")}</h1>
      <DepositDue visit={visit} token={token} failed={notice === "payment"} />
      {visit.status === "EXPIRED" && <p className="mb-8">{deposit("lapsed")}</p>}
      <VisitDetails visit={visit} />
      {visit.canCancel && (
        <section className="mt-8">
          <p className="mb-5">{t("changeUntil", { when: `${until.date}, ${until.time}` })}</p>
          {visit.canMove && (
            <Link href={`/manage/${token}/reschedule`} prefetch={false} className="btn max-sm:w-full">
              {t("move")}
            </Link>
          )}
          <details className="mt-4">
            <summary className="link cursor-pointer">{t("cancel")}</summary>
            <form action={cancelAction.bind(null, token)} className="mt-3 rounded-3xl bg-rose p-6">
              <p className="mb-4">{t("cancelAsk")}</p>
              {visit.deposit.paidSantim > 0 && (
                <p className="mb-4 font-semibold">{deposit(visit.deposit.isRefundable ? "cancelReturns" : "cancelKeeps", { amount: paid })}</p>
              )}
              <button type="submit" className="btn">
                {t("cancelYes")}
              </button>
            </form>
          </details>
        </section>
      )}
      {visit.isUpcoming && !visit.canCancel && (
        <section className="mt-8">
          <p>{t("tooLate")}</p>
          <ContactButtons className="mt-5" />
        </section>
      )}
      {!visit.isUpcoming && (
        <Link href="/book" className="btn mt-8 max-sm:w-full">
          {t("bookAgain")}
        </Link>
      )}
    </div>
  );
}
