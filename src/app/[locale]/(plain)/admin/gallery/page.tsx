import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { AdminForm, Check, Field, PhotoField } from "@/components/admin/form";
import { ActionNotice, Badge, LanguageFields, Section, texts, type Query } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { mediaUrl } from "@/lib/media";
import { requireAdmin } from "@/server/admin/access";
import { addPhotoAction, stockPhotosAction } from "@/server/admin/actions/content";
import { listGallery } from "@/server/admin/gallery";
import { adminMetadata } from "@/server/admin/page";
import { getSettings } from "@/server/admin/settings";

export const generateMetadata = adminMetadata("gallery");

export default async function GalleryPage({ searchParams }: { searchParams: Query }) {
  const admin = await requireAdmin();
  const [t, all, photo, text, items, settings, query] = await Promise.all([
    getTranslations("Admin.gallery"),
    getTranslations("Admin"),
    getTranslations("Admin.photo"),
    texts(),
    listGallery(admin),
    getSettings(admin),
    searchParams,
  ]);
  return (
    <>
      <ActionNotice query={query} />
      <h1 className="text-title">{all("nav.gallery")}</h1>
      <Section title={t("own")}>
        {items.length === 0 && <p>{t("none")}</p>}
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {items.map(({ id, media, isVisible }) => {
            const alt = media.translations.find((row) => row.locale === text.locale)?.alt ?? "";
            return (
              <li key={id} className="rounded-3xl bg-blush p-3">
                <Link href={`/admin/gallery/${id}`} className="block font-semibold underline-offset-4 hover:underline">
                  <span className="relative mb-2 block aspect-square overflow-hidden rounded-2xl bg-rose">
                    <Image src={mediaUrl(media.path)} fill sizes="(min-width: 80rem) 14rem, 45vw" alt="" className="object-cover" />
                  </span>
                  {alt}
                </Link>
                {!isVisible && <Badge tone="warn">{all("hidden")}</Badge>}
                {media.translations.some((row) => row.needsReview) && <p className="text-sm text-mauve">{all("toReview")}</p>}
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title={t("add")}>
        <AdminForm action={addPhotoAction} submit={t("addButton")} resetWhenDone>
          <PhotoField name="photo" label={t("photo")} hint={photo("hint")} />
          <Check name="consent" label={t("consent")} />
          <LanguageFields fields={[{ name: "alt", label: t("alt"), hint: t("altHint") }]} rows={[]} />
          <Check name="isVisible" label={t("visible")} defaultChecked />
          <Field name="sortOrder" label={all("order")} hint={all("orderHint")} inputMode="numeric" defaultValue="50" className="sm:max-w-60" />
        </AdminForm>
      </Section>
      <Section title={t("stock")} intro={t(settings.galleryShowsStock ? "stockOn" : "stockOff")}>
        <form action={stockPhotosAction.bind(null, !settings.galleryShowsStock)}>
          <button type="submit" className="btn btn-line">{t(settings.galleryShowsStock ? "stockHide" : "stockShow")}</button>
        </form>
      </Section>
    </>
  );
}
