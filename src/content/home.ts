import type { PhotoName } from "./photos";

/** The service in the small card at the top of Home. A sample choice, listed in LAUNCH_CHECKLIST.md. */
export const featuredService = "braids";

/** The buttons above the services on Home. A service the owner adds later is under "All" until it is added here. */
export const serviceKinds = ["filterStyle", "filterBraids", "filterColour", "filterCare"] as const;
export const kindOfService: Record<string, (typeof serviceKinds)[number] | undefined> = {
  "haircut-and-styling": "filterStyle",
  "bridal-styling": "filterStyle",
  braids: "filterBraids",
  "hair-colouring": "filterColour",
  "hair-treatment": "filterCare",
  "wash-and-blow-dry": "filterCare",
};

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
