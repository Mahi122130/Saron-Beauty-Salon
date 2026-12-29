import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { mediaUrl } from "@/lib/media";
import { Check, PhotoField } from "./form";

type Stored = { path: string; width: number; height: number };

/** The photo of a service or stylist: what is there now, a new one, or none. */
export async function PhotoFields({ photo, label }: { photo: Stored | null | undefined; label: string }) {
  const t = await getTranslations("Admin.photo");
  return (
    <div className="flex flex-wrap items-start gap-5">
      {photo && <Image src={mediaUrl(photo.path)} width={photo.width} height={photo.height} sizes="10rem" alt={t("now")} className="h-auto w-40 rounded-2xl" />}
      <div className="min-w-0 grow basis-60">
        <PhotoField name="photo" label={label} hint={t("hint")} optional />
        {photo && <Check name="removePhoto" label={t("remove")} />}
      </div>
    </div>
  );
}
