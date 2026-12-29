"use server";

import { z } from "zod";
import { refresh } from "next/cache";
import { routing } from "@/i18n/routing";
import { name, optionalEmail, phone, type FormState } from "../../forms";
import { requireAdmin } from "../access";
import { eraseClient } from "../../privacy";
import { mergeClients, saveClient } from "../clients";
import { failed, id, optionalText, read, type Mistakes } from "../fields";
import { goTo, guarded } from "./shared";

const clientSchema = z.object({
  name,
  phone,
  email: z.string().trim().default("").pipe(optionalEmail),
  locale: z.enum(routing.locales),
  notes: optionalText(2000),
});

export async function saveClientAction(rawId: string, _: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const clientId = id.parse(rawId);
  const mistakes: Mistakes = {};
  const data = read(clientSchema, form, mistakes);
  if (!data) return failed(mistakes)!;
  return guarded("client.save", async () => {
    const result = await saveClient(admin, clientId, { ...data, email: data.email ?? null, notes: data.notes ?? null });
    refresh();
    return result.ok ? { status: "stored" } : { error: "notPossible" };
  });
}

export async function mergeAction(rawKeepId: string, rawOtherId: string) {
  const admin = await requireAdmin();
  const [keepId, otherId] = [id.parse(rawKeepId), id.parse(rawOtherId)];
  const result = await mergeClients(admin, keepId, otherId);
  return goTo(`/admin/clients/${keepId}`, result.ok ? "merged" : "notPossible");
}

export async function eraseClientAction(rawId: string) {
  const admin = await requireAdmin();
  const clientId = id.parse(rawId);
  const result = await eraseClient(admin, clientId);
  return goTo(`/admin/clients/${clientId}`, result.ok ? "erased" : result.reason === "stillNeeded" ? "eraseRefused" : "notPossible");
}
