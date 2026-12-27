import { getLocale, getTranslations } from "next-intl/server";
import { displayPhone, whatsappUrl } from "@/lib/phone";
import { getSiteInfo } from "@/server/content";
import { ChatIcon, PhoneIcon } from "./icons";

/** Call and WhatsApp. `message` is what WhatsApp starts the chat with; the person can change it before sending. */
export async function ContactButtons({ message, className = "" }: { message?: string; className?: string }) {
  const [t, site] = await Promise.all([getTranslations("Salon"), getSiteInfo(await getLocale())]);
  if (!site) return null;
  return (
    <div className={`flex flex-wrap gap-3 max-sm:*:grow ${className}`}>
      <a href={`tel:${site.phone}`} className="btn">
        <PhoneIcon />
        <span className="tabular-nums">{displayPhone(site.phone)}</span>
      </a>
      <a href={whatsappUrl(site.whatsapp, message)} className="btn btn-line">
        <ChatIcon />
        {t("whatsapp")}
      </a>
    </div>
  );
}
