import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { SignOutButton } from "@/components/sign-out-button";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { requireRole } from "@/server/auth/session";
import { getOwnWorkingHours } from "@/server/stylists";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Stylist"))("title"), robots: { index: false } };
}

// 4 January 2026 was a Sunday, so weekday 0 lands on Sunday. The dates only supply names and times.
const sample = (weekday: number, minutes = 0) => new Date(Date.UTC(2026, 0, 4 + weekday, 0, minutes));

export default async function StylistPage() {
  const user = await requireRole("STYLIST");
  const [locale, t, format, hours] = await Promise.all([
    getLocale(),
    getTranslations("Stylist"),
    getFormatter(),
    getOwnWorkingHours(user.id),
  ]);
  const time = (min: number) =>
    format.dateTime(sample(0, min), { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
  return (
    <>
      <h1 className="text-4xl">{t("title")}</h1>
      <p className="mt-4">{t("greeting", { name: user.name })}</p>
      {hours ? (
        <>
          <h2 className="mt-12 text-2xl">{t("workingHours")}</h2>
          <dl className="mt-4 max-w-md divide-y divide-sand border-y border-sand">
            {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
              const ranges = hours.filter((h) => h.weekday === weekday);
              return (
                <div key={weekday} className="flex flex-wrap justify-between gap-x-6 py-3">
                  <dt className="font-semibold">{format.dateTime(sample(weekday), { weekday: "long", timeZone: "UTC" })}</dt>
                  <dd>
                    {ranges.length === 0
                      ? t("dayOff")
                      : ranges.map((r) => (
                          <span key={r.startMin} className="block">
                            {t("timeRange", { start: time(r.startMin), end: time(r.endMin) })}
                            {locale !== "en" && (
                              <span className="block text-sm text-cocoa">
                                {t("localTimeRange", { start: ethiopianClock(r.startMin), end: ethiopianClock(r.endMin) })}
                              </span>
                            )}
                          </span>
                        ))}
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      ) : (
        <p className="mt-8">{t("notLinked")}</p>
      )}
      <SignOutButton />
    </>
  );
}
