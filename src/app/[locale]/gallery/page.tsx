import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCall } from "@/components/closing-call";
import { Photo } from "@/components/photo";
import { StoredPhoto } from "@/components/stored-photo";
import { photos, type PhotoName } from "@/content/photos";
import { getGallery } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Gallery", "/gallery");

type Item = { name: PhotoName; className: string; position?: string; wide?: boolean };
const GROUPS = [
  {
    key: "braids",
    items: [
      { name: "cornrows", className: "col-span-2 aspect-5/4 md:aspect-3/2 lg:aspect-auto", position: "object-[50%_30%]", wide: true },
      { name: "beads", className: "aspect-4/5", position: "object-[50%_45%]" },
      { name: "twists", className: "aspect-4/5" },
    ],
  },
  {
    key: "natural",
    items: [
      { name: "curls", className: "aspect-square" },
      { name: "short", className: "aspect-square", position: "object-[70%_40%]" },
      { name: "profile", className: "col-span-2 aspect-3/2 lg:aspect-auto", wide: true },
      { name: "portrait", className: "aspect-4/5 lg:col-span-2 lg:aspect-3/2", position: "object-[50%_20%]" },
      { name: "smile", className: "aspect-4/5 lg:col-span-2 lg:aspect-3/2", position: "object-[50%_90%] lg:object-[50%_65%]" },
    ],
  },
  {
    key: "colour",
    items: [
      { name: "blonde", className: "aspect-3/4 max-md:col-span-2 max-md:aspect-square lg:col-span-2 lg:aspect-3/2", position: "object-[50%_15%]", wide: true },
      { name: "colour", className: "col-span-2 aspect-3/2 md:col-span-1 md:aspect-auto lg:col-span-2", position: "object-[55%_50%]", wide: true },
    ],
  },
  {
    key: "bridal",
    items: [
      { name: "pin", className: "col-span-2 aspect-3/2 lg:aspect-auto", wide: true },
      { name: "bridal", className: "aspect-4/5", position: "object-[50%_30%]" },
      { name: "styled", className: "aspect-4/5", position: "object-[50%_30%]" },
    ],
  },
] as const satisfies readonly { key: string; items: readonly Item[] }[];

export default async function GalleryPage() {
  const [t, salon, { own, showsStock }] = await Promise.all([getTranslations("Gallery"), getTranslations("Salon"), getGallery(await getLocale())]);
  const note = <p className="mx-auto mt-8 w-fit max-w-[44rem] rounded-3xl bg-rose px-6 py-4">{salon("photoNote")}</p>;
  return (
    <>
      <div className="page pt-10 pb-4 text-center lg:pt-14">
        <h1 className="mx-auto max-w-[52rem] text-display">{t("title")}</h1>
        <p className="mx-auto mt-5 max-w-[36rem] text-lead text-mauve">{t("intro")}</p>
        {own.length === 0 && showsStock && note}
      </div>
      {own.length > 0 && (
        <section className="page py-12 lg:py-14">
          <h2 className="text-title">{t("own")}</h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {own.map((photo, i) => (
              <li key={photo.id} className="frame fade aspect-4/5 rounded-3xl">
                <StoredPhoto path={photo.path} alt={photo.alt} priority={i < 2} sizes="(min-width: 76rem) 18rem, (min-width: 64rem) 23vw, 46vw" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {own.length === 0 && !showsStock && <p className="page py-12 text-center">{t("soon")}</p>}
      {own.length > 0 && showsStock && (
        <div className="page pt-4 text-center">
          <h2 className="text-title">{t("ideas")}</h2>
          {note}
        </div>
      )}
      {showsStock && GROUPS.map(({ key, items }, group) => (
        <section key={key} className={group % 2 ? "bg-blush" : ""}>
          <div className="page grid gap-y-6 py-12 lg:py-14">
            <h2 className="text-title">{t(key)}</h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {(items as readonly Item[]).map(({ name, className, position = "", wide }) => (
                <div key={name} className={`frame fade rounded-3xl ${className}`}>
                  <Photo
                    name={name}
                    priority={own.length === 0 && group === 0 && wide}
                    sizes={wide ? "(min-width: 76rem) 37rem, (min-width: 64rem) 46vw, 92vw" : "(min-width: 76rem) 37rem, 46vw"}
                    className={position}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}
      {showsStock && <section className="page py-12 lg:py-16">
        <h2 className="font-sans text-lg font-semibold">{t("credits")}</h2>
        <ul className="mt-2 flex flex-wrap gap-x-6">
          {Object.values(photos).map(({ photographer, source }) => (
            <li key={source}>
              <a href={source} className="flex min-h-11 min-w-11 items-center underline-offset-4 hover:underline">
                {photographer}
              </a>
            </li>
          ))}
        </ul>
      </section>}
      <ClosingCall />
    </>
  );
}
