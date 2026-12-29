import "server-only";
import { cookies } from "next/headers";
import { COLOUR_COOKIE, readColour } from "@/lib/colour";

/** The colour this visitor chose, so the first paint already has it. */
export const chosenColour = async () => readColour((await cookies()).get(COLOUR_COOKIE)?.value);
