import "server-only";
import { createTranslator } from "next-intl";
import type { Booking } from "@/generated/prisma/client";
import { loadMessages } from "@/i18n/messages";
import type { AppLocale } from "@/i18n/routing";
import { addisNow } from "@/lib/opening";
import { dateText, timeText } from "@/lib/time-text";
import { manageToken, manageUrl } from "../booking/link";
import { layoutEmail } from "../email/layout";
import type { Template } from "./queue";

type Extra = { stylistName: string; amountSantim?: number };

export async function buildVisitEmail(template: Template, locale: AppLocale, booking: Booking, { stylistName, amountSantim = 0 }: Extra) {
  const messages = await loadMessages(locale);
  const t = createTranslator({ locale, messages, namespace: "VisitEmails" });
  const [emails, book, visit, salon] = [
    createTranslator({ locale, messages, namespace: "Emails" }),
    createTranslator({ locale, messages, namespace: "Book" }),
    createTranslator({ locale, messages, namespace: "Visit" }),
    createTranslator({ locale, messages, namespace: "Salon" }),
  ];
  const date = dateText(locale, booking.startsAt, salon);
  const time = timeText(locale, addisNow(booking.startsAt).minutes, salon);
  const amount = salon("price", { amount: new Intl.NumberFormat(locale).format(amountSantim / 100) });
  const forSalon = template === "refundDue";
  return layoutEmail({
    locale,
    subject: t(`${template}.subject`, { date }),
    paragraphs: [...(forSalon ? [] : [emails("greeting", { name: booking.contactName })]), t(`${template}.body`, { amount })],
    details: [
      [book("service"), (booking.serviceNames as Record<string, string>)[locale] ?? ""],
      [book("date"), date],
      [book("time"), time],
      [book("stylist"), stylistName],
      [visit("reference"), booking.reference],
    ],
    // Made here from the booking and never stored. The salon's own copy has no link.
    link: forSalon ? undefined : { text: visit(template === "cancelled" || template === "refunded" ? "title" : "open"), url: manageUrl(locale, manageToken(booking)) },
    after: forSalon ? [] : [t("keep"), emails("signature")],
  });
}
