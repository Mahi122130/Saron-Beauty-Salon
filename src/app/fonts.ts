import { Instrument_Sans, Young_Serif } from "next/font/google";
import localFont from "next/font/local";

const serif = Young_Serif({ weight: "400", subsets: ["latin"], variable: "--font-latin-serif" });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-latin-sans" });

/*
 * Noto Ethiopic, cut down to the Ethiopic letters Amharic uses (U+1200 to U+137F) and the weights this site
 * needs. The full body font is 194 KB, which held back the page on slow connections.
 * They are used, and so downloaded, only on Amharic pages (see globals.css).
 */
const serifEthiopic = localFont({
  src: "../assets/fonts/NotoSerifEthiopic-amharic.woff2",
  weight: "600",
  variable: "--font-ethiopic-serif",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+1200-137F" }],
});
const sansEthiopic = localFont({
  src: "../assets/fonts/NotoSansEthiopic-amharic.woff2",
  weight: "400 600",
  variable: "--font-ethiopic-sans",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+1200-137F" }],
});

export const fontVariables = [serif, sans, serifEthiopic, sansEthiopic].map((f) => f.variable).join(" ");
