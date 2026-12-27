import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("Errors");
  return (
    <div className="page py-16 sm:py-24">
      <h1 className="text-title">{t("notFoundTitle")}</h1>
      <p className="mt-4">{t("notFoundBody")}</p>
      <Link href="/" className="btn mt-8">
        {t("backHome")}
      </Link>
    </div>
  );
}
