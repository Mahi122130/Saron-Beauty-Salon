import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "am", "om"],
  defaultLocale: "en",
  localePrefix: "always",
  // Off: it would repeat the language links as a header, built from the request instead of APP_URL.
  alternateLinks: false,
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" },
});

export type AppLocale = (typeof routing.locales)[number];
