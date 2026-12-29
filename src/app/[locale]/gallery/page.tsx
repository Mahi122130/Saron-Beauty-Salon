import { getLocale, getTranslations } from "next-intl/server";
import { ClosingCall } from "@/components/closing-call";
import { Photo } from "@/components/photo";
import { PhotoColumns, PhotoWall } from "@/components/photo-wall";
import { StoredPhoto } from "@/components/stored-photo";
import { photos, type PhotoName } from "@/content/photos";
import { getGallery } from "@/server/content";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("Gallery", "/gallery");

const KINDS = ["braids", "natural", "colour", "bridal"] as const;
// In an order that makes the three columns of a large screen about equally long.
const WALL: { name: PhotoName; kind: (typeof KINDS)[number]; position?: string }[] = [
  { name: "cornrows", kind: "braids", position: "object-[50%_30%]" },
  { name: "curls", kind: "natural" },
  { name: "pin", kind: "bridal", position: "object-[62%_50%]" },
  { name: "smile", kind: "natural", position: "object-[50%_90%]" },
  { name: "profile", kind: "natural", position: "object-[40%_50%]" },
  { name: "styled", kind: "bridal", position: "object-[50%_30%]" },
  { name: "colour", kind: "colour", position: "object-[55%_50%]" },
  { name: "short", kind: "natural", position: "object-[70%_40%]" },
  { name: "blonde", kind: "colour", position: "object-[50%_15%]" },
  { name: "beads", kind: "braids" },
  { name: "twists", kind: "braids" },
  { name: "bridal", kind: "bridal", position: "object-[50%_30%]" },
  { name: "portrait", kind: "natural", position: "object-[50%_20%]" },
];
const SIZES = "(min-width: 76rem) 15rem, (min-width: 64rem) 21vw, 46vw";
/** Two photos can have the same source, such as one with and one without its background. */
const CREDITS = [...new Map(Object.values(photos).map((p) => [p.source, p])).values()];

export default async function GalleryPage() {
  const [t, salon, { own, showsStock }] = await Promise.all([getTranslations("Gallery"), getTranslations("Salon"), getGallery(await getLocale())]);
  const intro = (
    <>
      <h1 className="text-display">{t("title")}</h1>
      <p className="mt-5 max-w-[34rem] text-lead">{t("intro")}</p>
    </>
  );
  const alone = showsStock && own.length === 0;
  return (
    <>
      {!alone && (
        <section className="-mt-7 bg-rose pt-7">
          <div className="page py-12 lg:py-16">
            {intro}
            {own.length === 0 && <p className="mt-10">{t("soon")}</p>}
            {own.length > 0 && (
              <>
                <h2 className="mt-12 mb-6 text-title">{t("own")}</h2>
                <PhotoColumns
                  className="lg:columns-4"
                  photos={own.map(({ id, path, alt, width, height }, i) => ({
                    id,
                    ratio: width / height,
                    photo: <StoredPhoto path={path} alt={alt} priority={i < 2} sizes={SIZES} />,
                  }))}
                />
              </>
            )}
          </div>
        </section>
      )}
      {showsStock && (
        <section className={alone ? "-mt-7 bg-rose pt-7" : "bg-blush"}>
          <div className="py-12 lg:py-16">
            <PhotoWall
              label={t("filter")}
              all={t("all")}
              kinds={KINDS.map((kind) => ({ kind, label: t(kind) }))}
              photos={WALL.map(({ name, kind, position }, i) => ({
                id: name,
                kind,
                ratio: photos[name].image.width / photos[name].image.height,
                photo: <Photo name={name} priority={alone && i === 0} sizes={SIZES} className={position} />,
              }))}
            >
              {alone ? intro : <h2 className="text-title">{t("ideas")}</h2>}
              <p className="mt-5 max-w-[34rem] text-sm">{salon("photoNote")}</p>
            </PhotoWall>
          </div>
        </section>
      )}
      {showsStock && <section className="page py-12 lg:py-16">
        <h2 className="font-sans text-lg font-semibold">{t("credits")}</h2>
        <ul className="mt-2 flex flex-wrap gap-x-6">
          {CREDITS.map(({ photographer, source }) => (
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
