import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Privacy and Terms: a draft notice, a list of contents and short sections. */
export async function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  const t = await getTranslations("Legal");
  return (
    <div className="page grid gap-x-16 pt-10 pb-20 lg:grid-cols-[18rem_minmax(0,1fr)] lg:pt-16 lg:pb-28">
      <div className="mb-10 lg:col-start-2 lg:mb-14">
        <h1 className="max-w-[44rem] text-title">{title}</h1>
        <p className="mt-6 max-w-[44rem] rounded-3xl bg-rose px-6 py-5">
          <strong className="mr-2 font-semibold">{t("draft")}</strong>
          {t("draftBody")}
        </p>
      </div>
      <nav aria-label={t("contents")} className="mb-10 rounded-3xl bg-blush p-6 lg:sticky lg:top-8 lg:row-span-2 lg:row-start-1 lg:mb-0 lg:self-start">
        <h2 className="font-sans font-semibold">{t("contents")}</h2>
        <ul className="mt-2">
          {sections.map(({ id, title }) => (
            <li key={id}>
              <a href={`#${id}`} className="flex min-h-11 items-center underline-offset-4 hover:underline">
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="max-w-[44rem] lg:col-start-2">
        {sections.map(({ id, title, body }) => (
          <section key={id} id={id} className="scroll-mt-8 border-t border-rose py-8 first:border-t-0 first:pt-0">
            <h2 className="text-item">{title}</h2>
            <p className="mt-3">{body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
