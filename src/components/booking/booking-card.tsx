import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { getPathname } from "@/i18n/navigation";
import { addisTime, DAY_PARTS } from "@/lib/slots";
import { dateText } from "@/lib/time-text";
import { ANY_STYLIST } from "@/server/booking/params";
import { getOpenDays } from "@/server/content";
import { ChevronIcon } from "../icons";

type Named = { slug: string; name: string };

function Field({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return (
    <label className="relative block rounded-2xl border border-mauve bg-blush">
      <span className="pointer-events-none absolute top-2.5 left-4 text-sm text-mauve">{label}</span>
      <select name={name} className="min-h-18 w-full cursor-pointer appearance-none truncate rounded-2xl bg-transparent pt-7 pr-10 pb-2 pl-4 font-semibold">
        {children}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2">
        <ChevronIcon />
      </span>
    </label>
  );
}

/** The start of a booking on Home. A plain form that opens the booking page with these choices. */
export async function BookingCard({ services, stylists }: { services: readonly Named[]; stylists: readonly Named[] }) {
  const [locale, t, salon, days] = await Promise.all([getLocale(), getTranslations("Book"), getTranslations("Salon"), getOpenDays(new Date())]);
  if (services.length === 0 || stylists.length === 0 || days.length === 0) return null;
  const options = (all: readonly Named[]) => all.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>);
  return (
    <form
      id="book-card"
      action={getPathname({ locale, href: "/book" })}
      className="grid gap-3 rounded-4xl bg-white p-5 shadow-soft sm:grid-cols-2 lg:grid-cols-[1.2fr_1.1fr_1.2fr_1fr_auto] lg:p-6"
    >
      <h2 className="px-1 text-item sm:col-span-2 lg:col-span-5">{t("cardTitle")}</h2>
      <Field name="service" label={t("service")}>{options(services)}</Field>
      <Field name="stylist" label={t("stylist")}>
        <option value={ANY_STYLIST}>{t("anyStylist")}</option>
        {options(stylists)}
      </Field>
      <Field name="date" label={t("date")}>
        <option value="">{t("firstFree")}</option>
        {days.map((day) => <option key={day} value={day}>{dateText(locale, addisTime(day), salon)}</option>)}
      </Field>
      <Field name="part" label={t("time")}>
        <option value="">{t("anyTime")}</option>
        {DAY_PARTS.map((part) => <option key={part} value={part}>{t(part)}</option>)}
      </Field>
      <button type="submit" className="btn sm:col-span-2 lg:col-span-1">{t("seeTimes")}</button>
    </form>
  );
}
