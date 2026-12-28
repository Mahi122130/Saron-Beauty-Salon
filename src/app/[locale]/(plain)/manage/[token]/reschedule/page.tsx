import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { InvalidLink } from "@/components/booking/invalid-link";
import { Notice } from "@/components/booking/notice";
import { StepHeading } from "@/components/booking/step-heading";
import { StylistChoice } from "@/components/booking/stylist-choice";
import { Summary } from "@/components/booking/summary";
import { TimePicker } from "@/components/booking/time-picker";
import { whenText } from "@/components/booking/visit-details";
import { Link, redirect } from "@/i18n/navigation";
import { toClock } from "@/lib/slots";
import { moveAction } from "@/server/booking/actions";
import { openManageLink } from "@/server/booking/manage";
import { ANY_STYLIST, choices, visitorWithin, withChoices } from "@/server/booking/params";
import { bookableStylists, findSlots } from "@/server/booking/slots";
import { getActiveStylists } from "@/server/content";
import { getDb } from "@/server/db";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Visit"))("moveTitle") };
}

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ReschedulePage({ params, searchParams }: Props) {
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
  if (!visit.canMove) return redirect({ href: `/manage/${token}`, locale });

  const made = choices.parse(query);
  const ids = await bookableStylists(getDb(), visit.serviceId);
  const stylists = (await getActiveStylists(locale)).filter((s) => ids.includes(s.id));
  // At first the choice is the one made when booking. "choose" asks again.
  const wanted = made.stylist ?? (visit.anyStylist ? ANY_STYLIST : visit.stylistSlug);
  const stylist = stylists.find((s) => s.slug === wanted);
  const asked = wanted !== ANY_STYLIST && !stylist;

  const page = `/manage/${token}/reschedule`;
  const slots = asked
    ? []
    : await findSlots(getDb(), {
        stylistIds: stylist ? [stylist.id] : ids,
        durationMin: visit.durationMin,
        now: new Date(),
        ignoreBookingId: visit.id,
      });
  const slot = slots.find((s) => s.date === made.date && s.minutes === made.time);
  const [was, will] = await Promise.all([whenText(visit.startsAt), slot && whenText(slot.startsAt)]);
  return (
    <div id="visit-page" className="mx-auto max-w-[50rem]">
      {(made.notice === "taken" || (made.time !== undefined && !slot && !asked)) && <Notice>{book("taken")}</Notice>}
      <StepHeading step={asked ? "stylist" : slot ? "confirm" : "time"}>{asked ? book("chooseStylist") : t("moveTitle")}</StepHeading>
      <p className="mt-3 mb-6">{t("moveKeep")}</p>
      <Summary
        title={visit.serviceName}
        changeLabel={book("change")}
        rows={[
          { label: t("now"), value: `${was.date}, ${was.time}` },
          ...(will ? [{ label: t("newTime"), value: `${will.date}, ${will.time}` }] : []),
          ...(asked
            ? []
            : [{ label: book("stylist"), value: stylist?.name ?? book("anyStylist"), change: withChoices(page, { stylist: "choose" }) }]),
        ]}
      />
      {asked && <StylistChoice stylists={stylists} href={(s) => withChoices(page, { stylist: s })} />}
      {!asked && !slot && (
        <TimePicker slots={slots} date={made.date} part={made.part} href={(c) => withChoices(page, { stylist: wanted, ...c })} />
      )}
      {slot && (
        <form action={moveAction.bind(null, token, { stylist: wanted, date: slot.date, time: toClock(slot.minutes) })} className="mt-8 flex flex-wrap gap-3 max-sm:*:grow">
          <button type="submit" className="btn">{t("moveConfirm")}</button>
          <Link href={withChoices(page, { stylist: wanted, date: slot.date })} prefetch={false} className="btn btn-line">{t("otherTime")}</Link>
        </form>
      )}
      <p className="mt-6">
        <Link href={`/manage/${token}`} prefetch={false} className="link">{t("back")}</Link>
      </p>
    </div>
  );
}
