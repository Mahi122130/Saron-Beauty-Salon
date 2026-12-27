import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getEnv } from "@/server/env";
import { isIndexable } from "@/server/indexing";

/** Pages are not blocked here: a crawler must be able to open a page to see its "noindex". */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return {
    rules: { userAgent: "*", disallow: "/api/" },
    ...((await isIndexable()) && { sitemap: `${getEnv().APP_URL}/sitemap.xml` }),
  };
}
