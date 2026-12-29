import { getLocale, getTranslations } from "next-intl/server";
import { mapUrl } from "@/content/home";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { getSiteInfo } from "@/server/content";
import { ArrowIcon, ChatIcon, PhoneIcon, PinIcon } from "./icons";

/** Finding, calling and messaging the salon, as three wide rows that are easy to tap. */
export async function ContactWays({ className = "" }: { className?: string }) {
  const [t, common, site] = await Promise.all([getTranslations("Contact"), getTranslations("Common"), getSiteInfo(await getLocale())]);
  if (!site) return <p className={className}>{t("missing")}</p>;
  const ways = [
    { icon: <PinIcon />, href: mapUrl(site.position), title: site.address, text: common("openMap") },
    { icon: <PhoneIcon />, href: `tel:${site.phone}`, title: t("call"), text: displayPhone(site.phone) },
    { icon: <ChatIcon />, href: whatsappUrl(site.whatsapp), title: t("message"), text: common("whatsapp") },
  ];
  return (
    <ul className={`grid gap-3 ${className}`}>
      {ways.map(({ icon, href, title, text }) => (
        <li key={href}>
          <a href={href} className="group flex items-center gap-4 rounded-4xl bg-white p-3 pr-5 shadow-pink ring-1 ring-rose transition-colors hover:bg-blush">
            <span className="grid size-13 shrink-0 place-items-center rounded-full bg-rose text-plum">{icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{title}</span>
              <span className="block text-plum underline underline-offset-4 tabular-nums">{text}</span>
            </span>
            <span className="shrink-0 text-plum transition-transform group-hover:translate-x-1">
              <ArrowIcon />
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
