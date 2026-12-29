import { randomUUID } from "node:crypto";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AdminForm, Field } from "@/components/admin/form";
import { ActionNotice, Badge, Confirm, Facts, nameOf, PaymentBadge, Section, texts, VisitBadge, type Query } from "@/components/admin/parts";
import { RefundSteps } from "@/components/admin/refund";
import { CopyLink } from "@/components/booking/copy-link";
import { SalonPaymentMethod } from "@/generated/prisma/enums";
import { Link } from "@/i18n/navigation";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { requireAdmin } from "@/server/admin/access";
import { cancelVisitAction, newLinkAction, outcomeAction, recordPaymentAction, removePaymentAction } from "@/server/admin/actions/bookings";
import { getBooking } from "@/server/admin/bookings";
import { adminMetadata, idFrom } from "@/server/admin/page";
import { manageToken, manageUrl } from "@/server/booking/link";

export const generateMetadata = adminMetadata("bookings");

export default async function BookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Query }) {
  const admin = await requireAdmin();
  const text = await texts();
  const id = idFrom((await params).id);
  const booking = id && (await getBooking(admin, id, text.locale));
  if (!booking) notFound();
  const [t, all, visit, book, salon, pay] = await Promise.all([
    getTranslations("Admin.bookings"),
    getTranslations("Admin"),
    getTranslations("Visit"),
    getTranslations("Book"),
    getTranslations("Salon"),
    getTranslations("Admin.payments"),
  ]);
  const { status, contactPhone, contactEmail, payments, restSantim, paidSantim } = booking;
  const now = new Date();
  const begun = booking.startsAt <= now;
  const booked = status === "CONFIRMED";
  const canCancel = booked || status === "HELD";
  const canPay = booked || status === "COMPLETED";
  const link = manageUrl(booking.locale, manageToken(booking));
  const linkWorks = canCancel && booking.endsAt > now;

  return (
    <>
      <ActionNotice query={await searchParams} />
      <Link href="/admin/bookings" className="link">{t("back")}</Link>
      <div className="mt-2 mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-title">{text.when(booking.startsAt)}</h1>
        <VisitBadge status={status} />
      </div>
      <Facts
        rows={[
          [visit("name"), booking.contactName],
          [t("phone"), contactPhone ? <a key="p" href={`tel:${contactPhone}`} className="link">{displayPhone(contactPhone)}</a> : "-"],
          [t("email"), contactEmail ?? t("noEmail")],
          [book("service"), nameOf(booking.serviceNames, text.locale)],
          [book("stylist"), `${booking.stylist.translations[0]?.name ?? ""}${booking.anyStylist ? ` (${t("anyStylist")})` : ""}`],
          [salon("timeLabel"), salon("duration", { minutes: String(booking.durationMin) })],
          [salon("priceLabel"), text.price(booking.priceSantim)],
          ...(booking.clientNote ? [[t("clientNote"), booking.clientNote] as const] : []),
          [visit("reference"), booking.reference],
          [t("made"), text.when(booking.createdAt)],
          ...(booking.cancelledAt ? [[t(booking.cancelledBy === "SALON" ? "cancelledBySalon" : "cancelledByClient"), text.when(booking.cancelledAt)] as const] : []),
          [t("client"), <Link key="c" href={`/admin/clients/${booking.client.id}`} className="link">{booking.client.name}</Link>],
        ]}
      />
      {booking.client.notes && <p className="mt-4 rounded-3xl bg-blush px-6 py-4 whitespace-pre-line">{booking.client.notes}</p>}

      <div className="mt-6 flex flex-wrap items-start gap-3">
        {booked && begun && (
          <>
            <form action={outcomeAction.bind(null, booking.id, "COMPLETED")}><button type="submit" className="btn">{t("completed")}</button></form>
            <form action={outcomeAction.bind(null, booking.id, "NO_SHOW")}><button type="submit" className="btn btn-line">{t("missed")}</button></form>
          </>
        )}
        {(status === "COMPLETED" || status === "NO_SHOW") && (
          <form action={outcomeAction.bind(null, booking.id, "CONFIRMED")}><button type="submit" className="btn btn-line">{t("undo")}</button></form>
        )}
        {booked && <Link href={`/admin/bookings/${booking.id}/move`} prefetch={false} className="btn btn-line">{t("move")}</Link>}
      </div>
      {canCancel && (
        <div className="mt-3">
          <Confirm
            label={t("cancel")}
            text={[t("cancelText"), paidSantim > 0 && t("cancelMoney", { amount: text.price(paidSantim) }), t(contactEmail ? "clientGetsEmail" : "clientGetsNoEmail")].filter(Boolean).join(" ")}
            button={t("cancelYes")}
            action={cancelVisitAction.bind(null, booking.id)}
          />
        </div>
      )}

      <Section id="payments" title={all("nav.payments")}>
        {payments.length === 0 && <p>{pay("none")}</p>}
        <ul>
          {payments.map((p) => (
            <li key={p.id} className="border-t border-rose py-4 first:border-t-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold tabular-nums">{text.price(p.amountSantim)}</span>
                <PaymentBadge status={p.status} />
                {p.isTest && <Badge>{pay("test")}</Badge>}
              </div>
              <p className="text-mauve">
                {[pay(p.purpose), p.salonMethod && pay(p.salonMethod), p.paidAt && text.when(p.paidAt), p.recordedBy && pay("by", { name: p.recordedBy.name })].filter(Boolean).join(" · ")}
              </p>
              <RefundSteps payment={p} place="booking" />
              {p.provider === "SALON" && p.status === "PAID" && (
                <Confirm label={pay("remove")} text={pay("removeText")} button={pay("removeYes")} action={removePaymentAction.bind(null, p.id, booking.id)} />
              )}
            </li>
          ))}
        </ul>
        {canPay && (
          <div className="mt-4 rounded-4xl bg-blush p-6">
            <h3 className="text-item">{pay("record")}</h3>
            <p className="mt-1 mb-5">{restSantim > 0 ? pay("rest", { amount: text.price(restSantim) }) : pay("allPaid")}</p>
            <AdminForm key={payments.length} action={recordPaymentAction.bind(null, booking.id)} submit={pay("recordButton")}>
              <input type="hidden" name="requestId" value={randomUUID()} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field name="amount" label={pay("amount")} inputMode="decimal" defaultValue={restSantim > 0 ? String(restSantim / 100) : ""} />
                <Field name="method" label={pay("method")} options={Object.values(SalonPaymentMethod).map((m) => ({ value: m, label: pay(m) }))} />
              </div>
            </AdminForm>
          </div>
        )}
      </Section>

      {linkWorks && (
        <Section title={visit("linkLabel")} intro={t("linkIntro")}>
          <CopyLink url={link} texts={{ label: visit("linkLabel"), copy: visit("copy"), copied: visit("copied"), failed: visit("copyFailed") }} />
          <div className="mt-2 flex flex-wrap gap-x-8">
            {contactPhone && <a href={whatsappUrl(contactPhone, t("linkMessage", { url: link }))} className="link">{t("linkSend")}</a>}
            <Confirm label={t("newLink")} text={t("newLinkText")} button={t("newLinkYes")} action={newLinkAction.bind(null, booking.id)} />
          </div>
        </Section>
      )}

      {booking.messages.length > 0 && (
        <Section title={t("messages")}>
          <ul>
            {booking.messages.map((m) => (
              <li key={m.id} className="flex flex-wrap justify-between gap-x-6 border-t border-rose py-3 first:border-t-0">
                <span>{t(`template.${m.template as "booked"}`)}</span>
                <span className={m.status === "FAILED" ? "font-semibold text-danger" : "text-mauve"}>
                  {t(`message.${m.status}`, { when: text.when(m.sentAt ?? m.nextAttemptAt) })}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
