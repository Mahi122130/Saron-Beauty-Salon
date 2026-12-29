import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Notice as Box } from "@/components/booking/notice";
import type { BookingStatus, PaymentStatus } from "@/generated/prisma/enums";
import { Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { addisNow } from "@/lib/opening";
import { addisTime, toClock } from "@/lib/slots";
import { dateText, timeText, weekdayName } from "@/lib/time-text";
import { NOTICES, type Notice } from "@/server/admin/actions/shared";
import { withChoices } from "@/server/booking/params";
import { Check, Field } from "./form";

export type Query = Promise<Record<string, string | string[] | undefined>>;
export const LANGUAGES: Record<AppLocale, string> = { en: "English", am: "አማርኛ", om: "Afaan Oromoo" };

export const nameIn = (rows: readonly { locale: AppLocale; name: string }[], locale: AppLocale) => (rows.find((r) => r.locale === locale) ?? rows[0])?.name ?? "";
export const nameOf = (serviceNames: unknown, locale: AppLocale) => (serviceNames as Record<string, string>)[locale] ?? "";

/** Prices and moments in the form each language uses. */
export async function texts() {
  const [locale, salon, format] = await Promise.all([getLocale(), getTranslations("Salon"), getFormatter()]);
  const date = (time: Date) => dateText(locale, time, salon);
  const clock = (minutes: number) => timeText(locale, minutes, salon);
  return {
    locale,
    date,
    clock,
    day: (text: string) => date(addisTime(text)),
    time: (time: Date) => clock(addisNow(time).minutes),
    when: (time: Date) => `${date(time)}, ${clock(addisNow(time).minutes)}`,
    price: (santim: number) => salon("price", { amount: format.number(santim / 100) }),
  };
}

const GOOD: readonly Notice[] = ["added", "saved", "booked", "cancelled", "moved", "outcome", "newLink", "paymentRecorded", "paymentRemoved", "refundAsked", "refundRecorded", "merged", "erased", "removed", "accountCreated", "accountRemoved"];

/** The result of the last action, named in the address. */
export async function ActionNotice({ query }: { query: Awaited<Query> }) {
  const notice = NOTICES.find((n) => n === query.notice);
  if (!notice) return null;
  const t = await getTranslations("Admin.notice");
  return <Box good={GOOD.includes(notice)}>{t(notice)}</Box>;
}

export function Badge({ tone = "plain", children }: { tone?: "plain" | "strong" | "warn"; children: ReactNode }) {
  const look = { plain: "bg-blush text-deep", strong: "bg-plum text-white", warn: "border border-danger bg-white text-danger" }[tone];
  return <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${look}`}>{children}</span>;
}

const VISIT_TONE = { CONFIRMED: "strong", HELD: "plain", COMPLETED: "plain", CANCELLED: "warn", NO_SHOW: "warn", EXPIRED: "plain" } as const;
export async function VisitBadge({ status }: { status: BookingStatus }) {
  return <Badge tone={VISIT_TONE[status]}>{(await getTranslations("Visit"))(status)}</Badge>;
}
export async function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={status === "REFUND_DUE" ? "warn" : status === "PAID" ? "strong" : "plain"}>{(await getTranslations("Admin.payments"))(status)}</Badge>;
}

export function Section({ id, title, intro, children }: { id?: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-6 border-t border-rose pt-8">
      <h2 className="text-item">{title}</h2>
      {intro && <p className="mt-2 max-w-[40rem] text-mauve">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Label and value in rows, for details. */
export function Facts({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="rounded-4xl bg-blush px-6 py-3 tabular-nums">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-6 border-t border-rose py-3 first:border-t-0">
          <dt className="text-mauve">{label}</dt>
          <dd className="min-w-0 font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One line of a list, with everything on it reachable through the link in the first cell. */
export function Row({ href, title, badge, children }: { href: string; title: string; badge?: ReactNode; children?: ReactNode }) {
  return (
    <li className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-rose px-2 py-4 first:border-t-0 hover:bg-blush">
      <div className="min-w-0">
        <Link href={href} className="inline-flex min-h-8 items-center font-semibold underline-offset-4 after:absolute after:inset-0 hover:underline">
          {title}
        </Link>
        <div className="text-mauve tabular-nums">{children}</div>
      </div>
      {badge}
    </li>
  );
}

export async function Pager({ page, hasMore, path, query }: { page: number; hasMore: boolean; path: string; query: Record<string, string | undefined> }) {
  if (page === 1 && !hasMore) return null;
  const t = await getTranslations("Admin");
  const to = (n: number) => withChoices(path, { ...query, page: n > 1 ? String(n) : undefined });
  return (
    <nav aria-label={t("pages")} className="mt-6 flex flex-wrap items-center gap-x-6">
      {page > 1 && <Link href={to(page - 1)} className="link">{t("previousPage")}</Link>}
      <span>{t("page", { page: String(page) })}</span>
      {hasMore && <Link href={to(page + 1)} className="link">{t("nextPage")}</Link>}
    </nav>
  );
}

/** A step that cannot be undone is explained first and only then offered. */
export function Confirm({ label, text, button, action }: { label: string; text: string; button: string; action: () => Promise<unknown> }) {
  return (
    <details>
      <summary className="link cursor-pointer">{label}</summary>
      <form action={action as () => Promise<void>} className="mt-2 rounded-3xl bg-rose p-6">
        <p className="mb-4 max-w-[36rem]">{text}</p>
        <button type="submit" className="btn">{button}</button>
      </form>
    </details>
  );
}

type TextRow = { locale: AppLocale; needsReview: boolean };
/** The same text in all three languages. A person says whether a translation was read by a native speaker. */
export async function LanguageFields<K extends string>({ fields, rows }: {
  fields: readonly { name: K; label: string; multiline?: boolean; hint?: string }[];
  rows: readonly (TextRow & Record<K, string>)[];
}) {
  const t = await getTranslations("Admin");
  return (
    <>
      {routing.locales.map((locale) => {
        const row = rows.find((r) => r.locale === locale);
        return (
          <fieldset key={locale} className="grid gap-4 rounded-3xl bg-blush p-5">
            <legend className="float-left font-serif text-item">{LANGUAGES[locale]}</legend>
            {fields.map(({ name, label, ...field }) => (
              <Field key={name} name={`${name}_${locale}`} label={label} lang={locale} defaultValue={row?.[name] ?? ""} {...field} />
            ))}
            {locale !== "en" && <Check name={`reviewed_${locale}`} label={t("reviewed")} hint={t("reviewedHint")} defaultChecked={row ? !row.needsReview : false} />}
          </fieldset>
        );
      })}
    </>
  );
}

type Part = { weekday: number; startMin: number; endMin: number };
/** Seven days with a start and an end, and for stylists a break. */
export async function WeekFields({ parts, breaks }: { parts: readonly Part[]; breaks?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("Admin.hours"), getLocale()]);
  return [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
    const day = parts.filter((p) => p.weekday === weekday).sort((a, b) => a.startMin - b.startMin);
    const [first, last] = [day[0], day.at(-1)];
    const clock = (minutes?: number) => (minutes === undefined ? "" : toClock(minutes));
    const field = (part: string, value?: number) => (
      <Field type="time" name={`day${weekday}_${part}`} label={t(part as "from")} defaultValue={clock(value)} optional className="min-w-32 grow basis-0 grid-cols-[minmax(0,1fr)] [&_input]:px-3" />
    );
    return (
      <fieldset key={weekday} className="min-w-0 rounded-3xl bg-blush p-4 sm:p-5">
        <legend className="float-left mb-2 w-full font-semibold">{weekdayName(locale, weekday)}</legend>
        <div className="flex w-full flex-wrap gap-3">
          {field("from", first?.startMin)}
          {field("to", last?.endMin)}
          {breaks && field("breakFrom", day.length > 1 ? first?.endMin : undefined)}
          {breaks && field("breakTo", day.length > 1 ? last?.startMin : undefined)}
        </div>
      </fieldset>
    );
  });
}
