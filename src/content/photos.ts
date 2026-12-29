import type { StaticImageData } from "next/image";
import beads from "@/assets/photos/beads.jpg";
import blonde from "@/assets/photos/blonde.jpg";
import bridal from "@/assets/photos/bridal.jpg";
import brush from "@/assets/photos/brush.jpg";
import colour from "@/assets/photos/colour.jpg";
import colourCutout from "@/assets/photos/colour-cutout.webp";
import cornrows from "@/assets/photos/cornrows.jpg";
import curls from "@/assets/photos/curls.jpg";
import interior from "@/assets/photos/interior.jpg";
import pin from "@/assets/photos/pin.jpg";
import portrait from "@/assets/photos/portrait.jpg";
import profile from "@/assets/photos/profile.jpg";
import short from "@/assets/photos/short.jpg";
import smile from "@/assets/photos/smile.jpg";
import styled from "@/assets/photos/styled.jpg";
import twists from "@/assets/photos/twists.jpg";
import wash from "@/assets/photos/wash.jpg";

type Photo = { image: StaticImageData; photographer: string; source: string; license: string };

const PEXELS = "https://www.pexels.com/license/";
const UNSPLASH = "https://unsplash.com/license";

/**
 * Stock placeholders, never the salon's own work, team or clients. The page that shows them must say so.
 * Alt text is in messages/*.json under Photos. Keep PHOTO_CREDITS.md in step with this list.
 */
export const photos = {
  curls: {
    image: curls,
    photographer: "Jessica Felicio",
    source: "https://unsplash.com/photos/_cvwXhGqG-o",
    license: UNSPLASH,
  },
  cornrows: {
    image: cornrows,
    photographer: "Charles Awelewa",
    source: "https://www.pexels.com/photo/top-view-of-stylish-braided-hairstyle-on-woman-33664383/",
    license: PEXELS,
  },
  blonde: {
    image: blonde,
    photographer: "Gustavo Fring",
    source: "https://www.pexels.com/photo/a-woman-sitting-on-a-chair-7156329/",
    license: PEXELS,
  },
  portrait: {
    image: portrait,
    photographer: "Ivan S",
    source: "https://www.pexels.com/photo/a-beautiful-woman-in-pink-long-sleeves-8499384/",
    license: PEXELS,
  },
  bridal: {
    image: bridal,
    photographer: "Clint Studios",
    source: "https://www.pexels.com/photo/elegant-bridal-profile-with-lace-dress-35129507/",
    license: PEXELS,
  },
  brush: {
    image: brush,
    photographer: "Xavier Messina",
    source: "https://www.pexels.com/photo/person-using-brush-on-afro-hair-12275469/",
    license: PEXELS,
  },
  short: {
    image: short,
    photographer: "Darina Belonogova",
    source: "https://www.pexels.com/photo/woman-with-afro-hair-7886229/",
    license: PEXELS,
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
  smile: {
    image: smile,
    photographer: "Mateus Oliveira",
    source: "https://www.pexels.com/photo/smiling-woman-with-curly-hair-on-pink-background-31744963/",
    license: PEXELS,
  },
  styled: {
    image: styled,
    photographer: "Grace Gyebi",
    source: "https://www.pexels.com/photo/woman-with-glamorous-curly-hairstyle-41416791/",
    license: PEXELS,
  },
  pin: {
    image: pin,
    photographer: "Chidi Young",
    source: "https://www.pexels.com/photo/elegant-bride-getting-ready-for-wedding-ceremony-31141639/",
    license: PEXELS,
  },
  profile: {
    image: profile,
    photographer: "Mikhail Nilov",
    source: "https://www.pexels.com/photo/close-up-photo-of-a-woman-with-afro-hair-6932096/",
    license: PEXELS,
  },
  colour: {
    image: colour,
    photographer: "Gabriela Brasiliano",
    source: "https://www.pexels.com/photo/smiling-woman-with-curly-hair-in-soft-lighting-33202157/",
    license: PEXELS,
  },
  /** The same photo without its background, for the top of Home. */
  colourCutout: {
    image: colourCutout,
    photographer: "Gabriela Brasiliano",
    source: "https://www.pexels.com/photo/smiling-woman-with-curly-hair-in-soft-lighting-33202157/",
    license: PEXELS,
  },
  /** This license asks for the credit that Terms shows under Photos. */
  interior: {
    image: interior,
    photographer: "Shixart1985",
    source: "https://commons.wikimedia.org/wiki/File:Interior_view_of_modern_beauty_salon.jpg",
    license: "https://creativecommons.org/licenses/by/2.0/",
  },
  /** Cropped to the hands and the hair: the people in the original are named there. */
  wash: {
    image: wash,
    photographer: "Jonathan L. Correa, U.S. Navy",
    source: "https://commons.wikimedia.org/wiki/File:Flickr_-_Official_U.S._Navy_Imagery_-_An_officer_shampoos_the_hair_of_a_Sailor_in_the_new_beauty_salon_aboard_USS_Iwo_Jima..jpg",
    license: "https://creativecommons.org/publicdomain/mark/1.0/",
  },
} satisfies Record<string, Photo>;

export type PhotoName = keyof typeof photos;
