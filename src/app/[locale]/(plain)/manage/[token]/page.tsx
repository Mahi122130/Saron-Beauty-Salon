import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { InvalidLink } from "@/components/booking/invalid-link";
import { Notice } from "@/components/booking/notice";
import { VisitDetails, whenText } from "@/components/booking/visit-details";
import { ContactButtons } from "@/components/contact-buttons";
import { Link } from "@/i18n/navigation";
import { cancelAction } from "@/server/booking/actions";
import { openManageLink } from "@/server/booking/manage";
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
  const visit = await openManageLink(token, locale);
  if (!visit) return <InvalidLink />;
  const { notice } = choices.parse(query);
  const until = await whenText(visit.changeUntil);
  return (
    <div id="visit-page" className="mx-auto max-w-[40rem]">
      {notice === "moved" && visit.status === "CONFIRMED" && <Notice good>{t("moved")}</Notice>}
      <h1 className="mb-7 text-title">{t("title")}</h1>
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
