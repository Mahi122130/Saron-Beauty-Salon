import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ANY_STYLIST } from "@/server/booking/params";

export const choiceClass =
  "flex h-full min-h-16 items-center justify-between gap-4 rounded-3xl border border-mauve px-5 py-4 hover:border-plum hover:bg-rose";

export async function StylistChoice({ stylists, href }: {
  stylists: readonly { slug: string; name: string; isSample: boolean }[];
  href: (stylist: string) => string;
}) {
  const [t, salon] = await Promise.all([getTranslations("Book"), getTranslations("Salon")]);
  return (
    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
      <li className="sm:col-span-2">
        <Link href={href(ANY_STYLIST)} prefetch={false} className={choiceClass}>
          <span>
            <span className="block font-semibold">{t("anyStylist")}</span>
            <span className="block text-sm">{t("anyStylistHint")}</span>
          </span>
        </Link>
      </li>
      {stylists.map((s) => (
        <li key={s.slug}>
          <Link href={href(s.slug)} prefetch={false} className={choiceClass}>
            <span className="font-semibold">{s.name}</span>
            {s.isSample && <span className="rounded-full bg-blush px-3 py-0.5 text-sm font-semibold text-plum">{salon("sample")}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
