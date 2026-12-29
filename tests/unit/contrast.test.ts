import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
const colour = (name: string) => {
  if (name === "white") return "#ffffff";
  const match = new RegExp(`--color-${name}: (#[0-9a-f]{6})`).exec(css);
  if (!match) throw new Error(`No colour named ${name}`);
  return match[1]!;
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [light, dark] = [luminance(colour(a)), luminance(colour(b))].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

test.each([
  ["deep", "white"], ["deep", "blush"], ["deep", "rose"], ["deep", "petal"],
  ["plum", "white"], ["plum", "blush"], ["plum", "rose"], ["plum", "petal"],
  ["mauve", "white"], ["mauve", "blush"],
  ["white", "plum"], ["white", "deep"], ["white", "berry"], ["rose", "deep"],
  ["danger", "white"], ["danger", "blush"], ["success", "white"],
])("%s text on %s has enough contrast (4.5:1)", (text, background) =>
  expect(ratio(text, background)).toBeGreaterThanOrEqual(4.5));
