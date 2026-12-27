import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { localeAlternates } from "@/i18n/metadata";
import { routing } from "@/i18n/routing";
import { getEnv } from "@/server/env";
import { isIndexable } from "@/server/indexing";
import { PUBLIC_PATHS } from "@/server/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  if (!(await isIndexable())) return [];
  const base = getEnv().APP_URL;
  return PUBLIC_PATHS.flatMap((path) =>
    routing.locales.map((locale) => {
      const { canonical, languages } = localeAlternates(locale, path);
      return {
        url: `${base}${canonical}`,
        alternates: { languages: Object.fromEntries(Object.entries(languages).map(([l, href]) => [l, `${base}${href}`])) },
      };
    }),
  );
}
