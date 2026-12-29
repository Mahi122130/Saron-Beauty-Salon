import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { DemoNote } from "@/components/booking/demo-note";
import { DepositDue } from "@/components/booking/deposit-due";
import { CopyLink } from "@/components/booking/copy-link";
import { VisitDetails, whenText } from "@/components/booking/visit-details";
import { ContactButtons } from "@/components/contact-buttons";
import { Link } from "@/i18n/navigation";
import { VISIT_COOKIE } from "@/server/booking/cookie";
import { manageUrl } from "@/server/booking/link";
import { openPaidVisit } from "@/server/booking/manage";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Visit"))("title") };
}

type Props = { params: Promise<{ reference: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Shows a visit only to the browser that booked it. To anyone else it does not say whether the reference exists. */
export default async function ConfirmationPage({ params, searchParams }: Props) {
  const [{ reference }, query, locale, t, deposit, jar] = await Promise.all([
    params, searchParams, getLocale(), getTranslations("Visit"), getTranslations("Deposit"), cookies(),
  ]);
  const token = jar.get(VISIT_COOKIE)?.value ?? "";
  const visit = await openPaidVisit(token, locale);
  if (!visit || visit.reference !== reference) {
    return (
      <div id="visit-page" className="mx-auto max-w-[40rem]">
        <h1 className="text-title">{t("lockedTitle")}</h1>
        <p className="mt-4">{t("lockedBody")}</p>
        <ContactButtons className="mt-6" />
      </div>
    );
  }
  const url = manageUrl(locale, token);
  const when = await whenText(visit.startsAt);
  const share = t("shareText", { when: `${when.date}, ${when.time}`, url });
  return (
    <div id="visit-page" className="mx-auto max-w-[40rem]">
      <h1 className="mb-7 text-title">{visit.status === "CONFIRMED" ? t("confirmedTitle") : visit.status === "HELD" ? deposit("waitingTitle") : t("title")}</h1>
      <DemoNote className="-mt-4 mb-7" />
      <DepositDue visit={visit} token={token} failed={query.notice === "payment"} />
      {visit.status === "EXPIRED" && <p className="mb-8">{deposit("lapsed")}</p>}
      <VisitDetails visit={visit} />
      <section className="mt-10">
        <h2 className="text-item">{t("linkTitle")}</h2>
        <p className="mt-2">{t("linkBody")}</p>
        {/* The email goes out once the visit is booked, so a visit that waits for its deposit does not promise one. */}
        {!(visit.hasEmail && visit.status !== "CONFIRMED") && (
          <p className="mt-2 font-semibold">{t(visit.hasEmail ? "emailComes" : "noMessages")}</p>
        )}
        <div className="mt-5">
          <CopyLink url={url} texts={{ label: t("linkLabel"), copy: t("copy"), copied: t("copied"), failed: t("copyFailed") }} />
        </div>
        <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} className="btn btn-line mt-3 max-sm:w-full">
          {t("share")}
        </a>
      </section>
      <p className="mt-6">
        <Link href={`/manage/${token}`} prefetch={false} className="link">
          {t("open")}
        </Link>
      </p>
    </div>
  );
}
