import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { AdminForm, Check, Field } from "@/components/admin/form";
import { Confirm, LanguageFields, Section } from "@/components/admin/parts";
import { Link } from "@/i18n/navigation";
import { mediaUrl } from "@/lib/media";
import { requireAdmin } from "@/server/admin/access";
import { removePhotoAction, savePhotoAction } from "@/server/admin/actions/content";
import { getGalleryItem } from "@/server/admin/gallery";
import { adminMetadata, idFrom } from "@/server/admin/page";

export const generateMetadata = adminMetadata("gallery");

export default async function GalleryItemPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const id = idFrom((await params).id);
  const item = id && (await getGalleryItem(admin, id));
  if (!item) notFound();
  const [t, all, photo] = await Promise.all([getTranslations("Admin.gallery"), getTranslations("Admin"), getTranslations("Admin.photo")]);
  const { path, width, height, translations } = item.media;
  return (
    <>
      <Link href="/admin/gallery" className="link">{all("back")}</Link>
      <h1 className="mt-2 mb-6 text-title">{t("photo")}</h1>
      <Image src={mediaUrl(path)} width={width} height={height} sizes="20rem" alt={photo("now")} className="mb-8 h-auto w-80 max-w-full rounded-3xl" />
      <AdminForm action={savePhotoAction.bind(null, item.id)} submit={all("save")}>
        <LanguageFields fields={[{ name: "alt", label: t("alt"), hint: t("altHint") }]} rows={translations} />
        <Check name="isVisible" label={t("visible")} defaultChecked={item.isVisible} />
        <Field name="sortOrder" label={all("order")} hint={all("orderHint")} inputMode="numeric" defaultValue={String(item.sortOrder)} className="sm:max-w-60" />
      </AdminForm>
      <Section title={t("remove")}>
        <Confirm label={t("remove")} text={t("removeText")} button={t("removeYes")} action={removePhotoAction.bind(null, item.id)} />
      </Section>
    </>
  );
}
