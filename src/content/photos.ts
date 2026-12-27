import type { StaticImageData } from "next/image";
import beads from "@/assets/photos/beads.jpg";
import cornrows from "@/assets/photos/cornrows.jpg";
import parting from "@/assets/photos/parting.jpg";
import twists from "@/assets/photos/twists.jpg";

type Photo = { image: StaticImageData; photographer: string; source: string; license: string };

const PEXELS = "https://www.pexels.com/license/";
const UNSPLASH = "https://unsplash.com/license";

/**
 * Stock placeholders, never the salon's own work, team or clients. The page that shows them must say so.
 * Alt text is in messages/*.json under Photos. Keep PHOTO_CREDITS.md in step with this list.
 */
export const photos = {
  cornrows: {
    image: cornrows,
    photographer: "Charles Awelewa",
    source: "https://www.pexels.com/photo/top-view-of-stylish-braided-hairstyle-on-woman-33664383/",
    license: PEXELS,
  },
  parting: {
    image: parting,
    photographer: "Mohamed B.",
    source: "https://unsplash.com/photos/IQSE1PF18Qo",
    license: UNSPLASH,
  },
  beads: {
    image: beads,
    photographer: "Hannah Bickmore",
    source: "https://www.pexels.com/photo/close-up-shot-of-a-braided-hair-with-wooden-beads-11268995/",
    license: PEXELS,
  },
  twists: {
    image: twists,
    photographer: "Malama Mushitu",
    source: "https://www.pexels.com/photo/close-up-of-textured-braids-on-a-woman-34191088/",
    license: PEXELS,
  },
} satisfies Record<string, Photo>;

export type PhotoName = keyof typeof photos;
