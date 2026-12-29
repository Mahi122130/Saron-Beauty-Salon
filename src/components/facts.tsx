import { getLocale, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getActiveServices, getOpening } from "@/server/content";

/** Three numbers in a band of colour. Counted from what the salon has entered, never claims. */
export async function Facts() {
  const [t, services, opening] = await Promise.all([getTranslations("About"), getActiveServices(await getLocale()), getOpening(new Date())]);
  const facts = [
    [services.length, t("factServices")],
    [opening.hours.length, t("factDays")],
    [routing.locales.length, t("factLanguages")],
  ] as const;
  return (
    <section className="on-dark bg-berry text-white">
      <dl className="page grid grid-cols-3 py-8 sm:py-10">
        {facts.map(([count, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-1 border-l border-white/40 px-2 text-center first:border-l-0 sm:px-4">
            <dt>{label}</dt>
            <dd className="font-serif text-display">{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
