import type { PhotoName } from "./photos";

/** Which services Home shows first. A sample choice, listed in LAUNCH_CHECKLIST.md. */
export const popularServices = ["braids", "hair-colouring", "hair-treatment", "bridal-styling"];

/** A service the owner adds later has no photo here, and its card then shows a plain rose panel. */
export const servicePhotos: Record<string, PhotoName | undefined> = {
  braids: "cornrows",
  "hair-colouring": "blonde",
  "hair-treatment": "portrait",
  "bridal-styling": "bridal",
  "wash-and-blow-dry": "brush",
  "haircut-and-styling": "short",
};

/** Until the exact position is in the settings, the map only searches for the area. */
export const mapUrl = (position?: { latitude: number; longitude: number } | null) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(position ? `${position.latitude},${position.longitude}` : "Abakirose, Legetafo, Ethiopia")}`;
