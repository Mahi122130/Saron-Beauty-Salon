import { getTranslations } from "next-intl/server";
import { ContactButtons } from "../contact-buttons";

export async function InvalidLink() {
  const t = await getTranslations("Visit");
  return (
    <div id="visit-page" className="mx-auto max-w-[40rem]">
      <h1 className="text-title">{t("invalidTitle")}</h1>
      <p className="mt-4">{t("invalidBody")}</p>
      <ContactButtons className="mt-6" />
    </div>
  );
}
