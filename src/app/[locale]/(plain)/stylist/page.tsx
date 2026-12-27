import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { SignOutButton } from "@/components/sign-out-button";
import { ethiopianClock } from "@/lib/ethiopian-time";
import { clockTime, weekdayName } from "@/lib/time-text";
import { requireRole } from "@/server/auth/session";
import { getOwnWorkingHours } from "@/server/stylists";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("Stylist"))("title"), robots: { index: false } };
}

export default async function StylistPage() {
  const user = await requireRole("STYLIST");
  const [locale, t, hours] = await Promise.all([
    getLocale(),
    getTranslations("Stylist"),
    getOwnWorkingHours(user.id),
  ]);
  return (
    <>
      <h1 className="text-title">{t("title")}</h1>
      <p className="mt-4">{t("greeting", { name: user.name })}</p>
      {hours ? (
        <>
          <h2 className="mt-12 text-2xl">{t("workingHours")}</h2>
          <dl className="mt-4 max-w-md divide-y divide-rose border-y border-rose">
            {[1, 2, 3, 4, 5, 6, 0].map((weekday) => {
              const ranges = hours.filter((h) => h.weekday === weekday);
              return (
                <div key={weekday} className="flex flex-wrap justify-between gap-x-6 py-3">
                  <dt className="font-semibold">{weekdayName(locale, weekday)}</dt>
                  <dd>
                    {ranges.length === 0
                      ? t("dayOff")
                      : ranges.map((r) => (
                          <span key={r.startMin} className="block">
                            {t("timeRange", { start: clockTime(locale, r.startMin), end: clockTime(locale, r.endMin) })}
                            {locale !== "en" && (
                              <span className="block text-sm text-mauve">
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
