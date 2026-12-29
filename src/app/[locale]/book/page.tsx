import { randomUUID } from "node:crypto";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { DepositPolicy } from "@/components/booking/deposit-policy";
import { DemoNote } from "@/components/booking/demo-note";
import { Notice } from "@/components/booking/notice";
import { StepHeading } from "@/components/booking/step-heading";
import { choiceClass, StylistChoice } from "@/components/booking/stylist-choice";
import { Summary, type SummaryRow } from "@/components/booking/summary";
import { TimePicker } from "@/components/booking/time-picker";
import { ContactButtons } from "@/components/contact-buttons";
import { ActionForm } from "@/components/form";
import { Link } from "@/i18n/navigation";
import { toClock } from "@/lib/slots";
import { dateText, timeText } from "@/lib/time-text";
import { getCurrentUser } from "@/server/auth/session";
import { bookAction } from "@/server/booking/actions";
import { HOLD_MINUTES } from "@/server/booking/create";
import { ANY_STYLIST, choices, visitorWithin, withChoices } from "@/server/booking/params";
import { bookableStylists, findSlots } from "@/server/booking/slots";
import { getActiveServices, getActiveStylists, getBookingRules } from "@/server/content";
import { getDb } from "@/server/db";
import { getDepositOffer } from "@/server/payments/deposits";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Book", "/book");

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** One question at a time. The choices are kept in the address, so "back" works and nothing is stored early. */
export default async function BookPage({ searchParams }: Props) {
  const made = choices.parse(await searchParams);
  const locale = await getLocale();
  const [t, salon, common, format, services, stylists, user] = await Promise.all([
    getTranslations("Book"),
    getTranslations("Salon"),
    getTranslations("Common"),
    getFormatter(),
    getActiveServices(locale),
    getActiveStylists(locale),
    getCurrentUser(),
  ]);
  const isStaff = user?.role === "ADMIN";
  const price = (santim: number) => salon("price", { amount: format.number(santim / 100) });
  const duration = (minutes: number) => salon("duration", { minutes: String(minutes) });

  const service = services.find((s) => s.slug === made.service);
  const offering = service ? stylists.filter((s) => s.services.some((o) => o.slug === service.slug)) : stylists;
  const stylist = offering.find((s) => s.slug === made.stylist);
  const stylistSlug = stylist?.slug ?? (made.stylist === ANY_STYLIST ? ANY_STYLIST : undefined);

  const allowed = !(service && stylistSlug) || (await visitorWithin("slots"));
  const slots =
    service && stylistSlug && allowed
      ? await findSlots(getDb(), {
          stylistIds: await bookableStylists(getDb(), service.id, stylist?.id),
          durationMin: service.durationMin,
          now: new Date(),
          byStaff: isStaff,
        })
      : [];
  const slot = slots.find((s) => s.date === made.date && s.minutes === made.time);
  const missed = made.notice === "taken" || (made.time !== undefined && !slot && allowed && Boolean(service && stylistSlug));

  const step = !service ? 1 : !stylistSlug ? 2 : !slot ? 3 : 4;
  const kept = { service: service?.slug, stylist: stylistSlug, date: made.date, part: made.part };
  const rows: SummaryRow[] = [
    ...(service ? [{ label: t("service"), value: service.name, more: `${duration(service.durationMin)}, ${price(service.priceSantim)}`, change: withChoices("/book", { ...kept, service: undefined }) }] : []),
    ...(stylistSlug
      ? [{ label: t("stylist"), value: stylist?.name ?? t("anyStylist"), change: withChoices("/book", { ...kept, stylist: undefined }) }]
      : []),
    ...(slot
      ? [{
          label: t("when"),
          value: `${dateText(locale, slot.startsAt, salon)}, ${timeText(locale, slot.minutes, salon)}`,
          change: withChoices("/book", kept),
        }]
      : []),
  ];
  const question = { 1: t("chooseService"), 2: t("chooseStylist"), 3: t("chooseTime"), 4: t("yourDetails") }[step];

  return (
    <div id="book" className="bg-blush">
      <div className="page grid items-start gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8 lg:py-14">
        {rows.length > 0 && (
          <Summary title={t("yourVisit")} rows={rows} changeLabel={t("change")} compact className="lg:sticky lg:top-8 lg:col-start-2 lg:row-start-1" />
        )}
        <div className="min-w-0 rounded-4xl bg-white p-5 shadow-soft sm:p-10 lg:col-start-1 lg:row-start-1">
          <p className="mb-2 text-sm text-mauve">{t("step", { step: String(step), total: "4" })}</p>
          {isStaff && <p className="mb-6 rounded-3xl bg-blush px-6 py-4">{t("staff")}</p>}
          {missed && <Notice>{t("taken")}</Notice>}
          {made.notice === "changed" && slot && <Notice>{t("changed")}</Notice>}
          <StepHeading step={String(step)}>{question}</StepHeading>

          {step === 1 && (
            <ul className="mt-6 grid gap-3">
              {services.length === 0 && <li>{salon("noServices")}</li>}
              {services
                .filter((s) => !stylist || stylist.services.some((o) => o.slug === s.slug))
                .map((s) => (
                  <li key={s.id}>
                    <Link href={withChoices("/book", { ...kept, service: s.slug })} prefetch={false} className={`${choiceClass} flex-wrap`}>
                      <span className="min-w-0 basis-60 grow">
                        <span className="block font-serif text-item">{s.name}</span>
                        <span className="block">{s.description}</span>
                      </span>
                      <span className="flex gap-x-4 tabular-nums sm:flex-col sm:items-end">
                        <span className="font-semibold text-plum">{price(s.priceSantim)}</span>
                        <span>{duration(s.durationMin)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}

          {step === 2 &&
            (offering.length === 0 ? (
              <p className="mt-6">{t("noStylists")}</p>
            ) : (
              <StylistChoice stylists={offering} href={(s) => withChoices("/book", { ...kept, stylist: s })} />
            ))}

          {step === 3 &&
            (allowed ? (
              <TimePicker slots={slots} date={made.date} part={made.part} href={(c) => withChoices("/book", { service: service!.slug, stylist: stylistSlug, ...c })} />
            ) : (
              <p className="mt-6">{t("tooMany")}</p>
            ))}

          {step === 4 && <Details service={service!} stylist={stylistSlug!} date={slot!.date} time={toClock(slot!.minutes)} />}
        </div>

        <section className="lg:col-start-1">
          <h2 className="text-item">{t("helpTitle")}</h2>
          <ContactButtons message={t("prefill")} className="mt-4" />
        </section>
      </div>
    </div>
  );

  async function Details({ service, stylist, date, time }: { service: (typeof services)[number]; stylist: string; date: string; time: string }) {
    const [auth, deposit, rules, offer] = await Promise.all([getTranslations("Auth"), getTranslations("Deposit"), getBookingRules(), isStaff ? null : getDepositOffer()]);
    const now = offer?.amountFor(service.priceSantim) ?? 0;
    const own = user?.role === "CLIENT" ? user : null;
    const client = own && (await getDb().client.findUnique({ where: { userId: own.id }, select: { name: true, phone: true } }));
    const hours = String(Math.round(((rules?.changeCutoffMin ?? 0) / 60) * 10) / 10);
    return (
      <>
        <DemoNote className="mt-3" />
        <p className="mt-3 mb-7">
          {!now && t("payAtSalon")} {t("changeRule", { hours })}
        </p>
        <ActionForm
          action={bookAction}
          submit={t("confirm")}
          beforeSubmit={now > 0 && <DepositPolicy terms={offer!.terms} className="rounded-3xl bg-blush px-6 py-5" />}
          hidden={{ requestId: randomUUID(), service: service.slug, stylist, date, time, price: String(service.priceSantim), ...(now && { deposit: String(now) }) }}
          fields={[
            { name: "name", label: auth("name"), autoComplete: "name", defaultValue: client?.name ?? own?.name },
            { name: "phone", label: t("phone"), hint: t("phoneHint"), type: "tel", inputMode: "tel", autoComplete: "tel", defaultValue: client?.phone ?? "" },
            { name: "email", label: t("email"), hint: t("emailHint"), type: "email", autoComplete: "email", optional: true, defaultValue: own?.email },
            { name: "note", label: t("note"), hint: t("noteHint"), optional: true, multiline: true },
            ...(now
              ? [{
                  name: "pay",
                  label: deposit("choose"),
                  defaultValue: "salon",
                  choices: [
                    { value: "salon", label: deposit("salon"), hint: deposit("salonHint", { price: price(service.priceSantim) }) },
                    {
                      value: "deposit",
                      label: deposit("deposit", { amount: price(now) }),
                      hint: [deposit("depositHint", { rest: price(service.priceSantim - now), minutes: String(HOLD_MINUTES) }), offer?.isTest && deposit("test")].filter(Boolean).join(" "),
                    },
                  ],
                }]
              : []),
          ]}
        >
          <p className="mt-5 text-sm text-mauve">{t("agree")}</p>
          <p className="flex gap-x-6">
            <Link href="/terms" className="link">{common("terms")}</Link>
            <Link href="/privacy" className="link">{common("privacy")}</Link>
          </p>
        </ActionForm>
      </>
    );
  }
}
