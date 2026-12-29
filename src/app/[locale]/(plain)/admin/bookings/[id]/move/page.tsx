import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ActionNotice, texts, type Query } from "@/components/admin/parts";
import { StepHeading } from "@/components/booking/step-heading";
import { StylistChoice } from "@/components/booking/stylist-choice";
import { Summary } from "@/components/booking/summary";
import { TimePicker } from "@/components/booking/time-picker";
import { Link, redirect } from "@/i18n/navigation";
import { toClock } from "@/lib/slots";
import { requireAdmin } from "@/server/admin/access";
import { moveVisitAction } from "@/server/admin/actions/bookings";
import { getBooking } from "@/server/admin/bookings";
import { adminMetadata, idFrom } from "@/server/admin/page";
import { ANY_STYLIST, choices, withChoices } from "@/server/booking/params";
import { bookableStylists, findSlots } from "@/server/booking/slots";
import { getActiveStylists } from "@/server/content";
import { getDb } from "@/server/db";

export const generateMetadata = adminMetadata("bookings");

export default async function MovePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Query }) {
  const admin = await requireAdmin();
  const [text, query] = [await texts(), await searchParams];
  const id = idFrom((await params).id);
  const booking = id && (await getBooking(admin, id, text.locale));
  if (!booking) notFound();
  const home = `/admin/bookings/${booking.id}`;
  if (booking.status !== "CONFIRMED") return redirect({ href: home, locale: text.locale });

  const [t, visit, book] = await Promise.all([getTranslations("Admin.bookings"), getTranslations("Visit"), getTranslations("Book")]);
  const made = choices.parse(query);
  const ids = await bookableStylists(getDb(), booking.serviceId);
  const stylists = (await getActiveStylists(text.locale)).filter((s) => ids.includes(s.id));
  const wanted = made.stylist ?? booking.stylist.slug;
  const stylist = stylists.find((s) => s.slug === wanted);
  const asked = wanted !== ANY_STYLIST && !stylist; // the stylist has left or no longer does this service
  const page = `${home}/move`;
  const slots = asked
    ? []
    : await findSlots(getDb(), { stylistIds: stylist ? [stylist.id] : ids, durationMin: booking.durationMin, now: new Date(), ignoreBookingId: booking.id, byStaff: true });
  const slot = slots.find((s) => s.date === made.date && s.minutes === made.time);
  return (
    <div className="max-w-[50rem]">
      <ActionNotice query={query} />
      <StepHeading step={asked ? "stylist" : slot ? "confirm" : "time"}>{asked ? book("chooseStylist") : t("moveTitle")}</StepHeading>
      <p className="mt-3 mb-6">{t(booking.contactEmail ? "moveEmail" : "moveNoEmail")}</p>
      <Summary
        title={booking.contactName}
        changeLabel={book("change")}
        rows={[
          { label: visit("now"), value: text.when(booking.startsAt), more: booking.stylist.translations[0]?.name },
          ...(!asked ? [{ label: book("stylist"), value: stylist?.name ?? book("anyStylist"), change: withChoices(page, { stylist: "choose" }) }] : []),
          ...(slot ? [{ label: visit("newTime"), value: text.when(slot.startsAt) }] : []),
        ]}
      />
      {asked && <StylistChoice stylists={stylists} href={(s) => withChoices(page, { stylist: s })} />}
      {!asked && !slot && <TimePicker slots={slots} date={made.date} part={made.part} href={(c) => withChoices(page, { stylist: wanted, ...c })} />}
      {slot && (
        <form action={moveVisitAction.bind(null, booking.id, { stylist: wanted, date: slot.date, time: toClock(slot.minutes) })} className="mt-8 flex flex-wrap gap-3 max-sm:*:grow">
          <button type="submit" className="btn">{t("moveYes")}</button>
          <Link href={withChoices(page, { stylist: wanted, date: slot.date })} prefetch={false} className="btn btn-line">{visit("otherTime")}</Link>
        </form>
      )}
      <Link href={home} prefetch={false} className="link mt-6">{t("backToVisit")}</Link>
    </div>
  );
}
