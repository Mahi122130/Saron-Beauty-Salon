import { getLocale, getTranslations } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { getActiveServices, getSiteInfo } from "@/server/content";
import { getEnv } from "@/server/env";
import { isIndexable } from "@/server/indexing";

/**
 * What search engines may show about the salon. Hours and prices are left out: they start as samples, and the
 * website cannot tell when the owner has confirmed them. The phone number appears once it is a real one.
 */
export async function StructuredData() {
  const locale = await getLocale();
  const [t, site, services, indexable] = await Promise.all([
    getTranslations("Common"),
    getSiteInfo(locale),
    getActiveServices(locale),
    isIndexable(),
  ]);
  if (!site) return null;
  const base = getEnv().APP_URL;
  const data = {
    "@context": "https://schema.org",
    "@type": "HairSalon",
    "@id": `${base}/#salon`,
    name: t("salonName"),
    description: site.aboutText,
    url: `${base}${getPathname({ locale, href: "/" })}`,
    address: { "@type": "PostalAddress", streetAddress: site.address, addressLocality: "Legetafo", addressCountry: "ET" },
    ...(site.position && { geo: { "@type": "GeoCoordinates", ...site.position } }),
    ...(indexable && { telephone: site.phone }),
    makesOffer: services.map(({ name, description }) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name, description } })),
  };
  // "<" is escaped so that no text from the database can end the script early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
