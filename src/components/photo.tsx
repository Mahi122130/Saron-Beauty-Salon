import Image from "next/image";
import { useTranslations } from "next-intl";
import { photos, type PhotoName } from "@/content/photos";

/** Fills its parent, which must be positioned and have a size. */
export function Photo({ name, sizes, priority, className = "" }: { name: PhotoName; sizes: string; priority?: boolean; className?: string }) {
  const t = useTranslations("Photos");
  return (
    <Image
      src={photos[name].image}
      alt={t(name)}
      fill
      sizes={sizes}
      placeholder="blur"
      preload={priority}
      fetchPriority={priority ? "high" : undefined}
      className={`object-cover ${className}`}
    />
  );
}
