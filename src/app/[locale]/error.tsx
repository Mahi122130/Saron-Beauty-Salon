"use client";

import { useTranslations } from "next-intl";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("Errors");
  return (
    <div role="alert" className="page py-16 sm:py-24">
      <h1 className="text-title">{t("errorTitle")}</h1>
      <p className="mt-4">{t("errorBody")}</p>
      <button type="button" onClick={reset} className="btn mt-8">
        {t("retry")}
      </button>
    </div>
  );
}
