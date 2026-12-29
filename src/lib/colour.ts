import { z } from "zod";

/** The colours a visitor can choose for the site. Each one is a block in globals.css. */
export const COLOURS = ["pink", "purple", "green", "blue"] as const;
export type Colour = (typeof COLOURS)[number];

export const COLOUR_COOKIE = "saron_colour";

/** The cookie comes from the browser, so anything unknown means pink. */
export const readColour = (value: unknown): Colour => z.enum(COLOURS).catch("pink").parse(value);
