import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { BookingBar } from "@/components/booking-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { routing } from "@/i18n/routing";
import { chosenColour } from "@/server/colour";
import { getEnv } from "@/server/env";
import { isIndexable } from "@/server/indexing";
import { fontVariables } from "../fonts";
import "../globals.css";

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  await connection();
  const env = getEnv();
  const t = await getTranslations({ locale, namespace: "Common" });
  return {
    metadataBase: new URL(env.APP_URL),
    title: { default: t("salonName"), template: `%s | ${t("salonName")}` },
    // See isIndexable: only the live site, and only with real contact details.
    ...((await isIndexable()) ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  await connection(); // settings are read when the server runs, not when the app is built
  const [t, messages, colour] = await Promise.all([getTranslations("Common"), getMessages(), chosenColour()]);
  // Only what Client Components use: every text sent here is downloaded with each page.
  const { Common, Auth, FormErrors, FormStatus, Errors } = messages;
  return (
    <html lang={locale} data-colour={colour} className={fontVariables} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">
        <a href="#content" className="on-dark sr-only focus:not-sr-only focus:bg-deep focus:p-3 focus:text-white">
          {t("skipToContent")}
        </a>
        {getEnv().APP_ENV === "demo" && (
          <p className="bg-rose px-5 py-2 text-center font-semibold">{t("demoLabel")}</p>
        )}
        <NextIntlClientProvider messages={{ Common, Auth, FormErrors, FormStatus, Errors }}>
          <SiteHeader colour={colour} />
          <main id="content" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <SiteFooter colour={colour} />
          <BookingBar />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
