import Image from "next/image";
import { servicePhotos } from "@/content/home";
import { mediaUrl } from "@/lib/media";
import { Photo } from "./photo";
import { StylistArch } from "./stylist-arch";

type Look = { sizes: string; className?: string };

/** An uploaded photo. Fills its parent, which must be positioned and have a size. */
export const StoredPhoto = ({ path, alt, sizes, priority, className = "" }: { path: string; alt: string; priority?: boolean } & Look) => (
  <Image src={mediaUrl(path)} alt={alt} fill sizes={sizes} preload={priority} className={`object-cover ${className}`} />
);

/** The salon's own photo of a service. Until there is one, a stock photo, or nothing. */
export function ServicePhoto({ service, priority, ...look }: { service: { slug: string; name: string; image: string | null }; priority?: boolean } & Look) {
  if (service.image) return <StoredPhoto path={service.image} alt={service.name} priority={priority} {...look} />;
  const stock = servicePhotos[service.slug];
  return stock && <Photo name={stock} priority={priority} {...look} />;
}

/** For the note that every page with stock photos carries. */
export const usesStock = (services: readonly { slug: string; image: string | null }[]) => services.some((s) => !s.image && servicePhotos[s.slug]);

/** The stylist's portrait, or an initial. Never a stock photo of somebody else. */
export function Portrait({ stylist, index, className, sizes }: { stylist: { name: string; photo: string | null }; index: number; className: string; sizes: string }) {
  if (!stylist.photo) return <StylistArch name={stylist.name} index={index} className={className} />;
  return (
    <span className={`relative block overflow-hidden rounded-t-full ${className}`}>
      <StoredPhoto path={stylist.photo} alt={stylist.name} sizes={sizes} />
    </span>
  );
}
