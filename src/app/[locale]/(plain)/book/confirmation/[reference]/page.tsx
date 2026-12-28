import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { CopyLink } from "@/components/booking/copy-link";
import { VisitDetails, whenText } from "@/components/booking/visit-details";
import { ContactButtons } from "@/components/contact-buttons";
import { Link } from "@/i18n/navigation";
import { VISIT_COOKIE } from "@/server/booking/cookie";
import { manageUrl } from "@/server/booking/link";
import { openManageLink } from "@/server/booking/manage";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Visit"))("title") };
}

/** Shows a visit only to the browser that booked it. To anyone else it does not say whether the reference exists. */
export default async function ConfirmationPage({ params }: { params: Promise<{ reference: string }> }) {
  const [{ reference }, locale, t, jar] = await Promise.all([params, getLocale(), getTranslations("Visit"), cookies()]);
  const token = jar.get(VISIT_COOKIE)?.value ?? "";
  const visit = await openManageLink(token, locale);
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
      <h1 className="mb-7 text-title">{visit.status === "CONFIRMED" ? t("confirmedTitle") : t("title")}</h1>
      <VisitDetails visit={visit} />
      <section className="mt-10">
        <h2 className="text-item">{t("linkTitle")}</h2>
        <p className="mt-2">{t("linkBody")}</p>
        <p className="mt-2 mb-5 font-semibold">{t("noMessages")}</p>
        <CopyLink url={url} texts={{ label: t("linkLabel"), copy: t("copy"), copied: t("copied"), failed: t("copyFailed") }} />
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
