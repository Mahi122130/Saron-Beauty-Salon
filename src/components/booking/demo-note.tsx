import { useTranslations } from "next-intl";
import { getEnv } from "@/server/env";

/** On the demo only: nobody at the salon sees these bookings, so whoever books must know it. */
export function DemoNote({ className = "" }: { className?: string }) {
  const t = useTranslations("Common");
  if (getEnv().APP_ENV !== "demo") return null;
  return <p className={`text-sm text-mauve ${className}`}>{t("demoLabel")}</p>;
}
