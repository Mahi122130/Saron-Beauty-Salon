import type en from "../../messages/en.json";
import type { AppLocale } from "./routing";

export async function loadMessages(locale: AppLocale): Promise<typeof en> {
  return (await import(`../../messages/${locale}.json`)).default;
}
