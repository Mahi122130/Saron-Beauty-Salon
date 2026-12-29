import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { COLOURS, readColour } from "@/lib/colour";

const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
const block = (name: string) => css.split(`[data-colour="${name}"] {`)[1]?.split("}")[0] ?? "";
const colour = (name: string, theme: string = "pink") => {
  if (name === "white") return "#ffffff";
  const find = (text: string) => new RegExp(`--color-${name}: (#[0-9a-f]{6})`).exec(text)?.[1];
  // Danger and success are the same in every colour. Pink is the first block of the file.
  const value = (theme === "pink" ? undefined : find(block(theme))) ?? (theme === "pink" || ["danger", "success"].includes(name) ? find(css) : undefined);
  if (!value) throw new Error(`No colour named ${name} in ${theme}`);
  return value;
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string, theme: string) => {
  const [light, dark] = [luminance(colour(a, theme)), luminance(colour(b, theme))].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

describe.each(COLOURS)("%s", (theme) => test.each([
  ["deep", "white"], ["deep", "blush"], ["deep", "rose"], ["deep", "petal"],
  ["plum", "white"], ["plum", "blush"], ["plum", "rose"], ["plum", "petal"],
  ["mauve", "white"], ["mauve", "blush"],
  ["white", "plum"], ["white", "deep"], ["white", "berry"], ["rose", "deep"],
  ["danger", "white"], ["danger", "blush"], ["success", "white"],
])("%s text on %s has enough contrast (4.5:1)", (text, background) =>
  expect(ratio(text, background, theme)).toBeGreaterThanOrEqual(4.5)));

test("the pink button shows the salon's own pink", () => {
  for (const name of ["petal", "plum"]) expect(block("pink")).toContain(`--color-${name}: ${colour(name)}`);
});

test("an unknown colour in the cookie means pink", () => {
  expect([undefined, "", "red", '"><script>', "blue"].map(readColour)).toEqual(["pink", "pink", "pink", "pink", "blue"]);
});
