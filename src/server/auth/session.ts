import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import type { Role } from "@/generated/prisma/enums";
import { redirect } from "@/i18n/navigation";
import { getDb } from "../db";
import { getAuth } from "./auth";

/** Reads the account from the database each time, so role changes and deactivation apply at once. */
export async function getUserFromHeaders(requestHeaders: Headers) {
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const user = await getDb().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, locale: true, isActive: true },
  });
  return user?.isActive ? user : null;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getUserFromHeaders>>>;

export const getCurrentUser = cache(async () => getUserFromHeaders(await headers()));

export function checkAccess(user: Pick<CurrentUser, "role"> | null, roles: readonly Role[]) {
  if (!user) return "sign-in" as const;
  return roles.includes(user.role) ? ("allowed" as const) : ("forbidden" as const);
}

/** Call at the top of every protected page and server action. */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  const access = checkAccess(user, roles);
  if (access === "sign-in") redirect({ href: "/sign-in", locale: await getLocale() });
  if (access === "forbidden") notFound(); // does not confirm that the page exists
  return user!;
}
