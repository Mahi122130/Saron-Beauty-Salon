import "server-only";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { Role } from "@/generated/prisma/enums";
import { getDb } from "../db";

/** For trusted scripts only: the email address counts as verified. */
export async function createUserWithPassword(input: { email: string; name: string; password: string; role: Role }) {
  const id = randomUUID();
  const password = await hashPassword(input.password);
  return getDb().user.create({
    data: {
      id,
      name: input.name,
      email: input.email.toLowerCase(),
      emailVerified: true,
      role: input.role,
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password } },
    },
  });
}
