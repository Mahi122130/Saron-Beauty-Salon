import "server-only";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import type messages from "../../../messages/en.json";
import { id } from "./fields";

type Nav = keyof typeof messages.Admin.nav;
/** The title of a dashboard page. Its name says nothing that a visitor could not guess. */
export const adminMetadata = (name: Nav) => async (): Promise<Metadata> => ({ title: (await getTranslations("Admin.nav"))(name) });

export const pageNumber = z.coerce.number().int().min(1).max(10_000).catch(1);
export const search = z.string().trim().max(100).optional().catch(undefined).transform((v) => v || undefined);
/** The ID in an address, or null when it cannot be one: "new" for something that does not exist yet. */
export const idFrom = (raw: string) => id.safeParse(raw).data ?? null;
