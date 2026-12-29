import "server-only";
import { checkAccess, requireRole, type CurrentUser } from "../auth/session";

declare const checked: unique symbol;
/**
 * A user who has been checked to be an admin. Every admin function takes one as its first argument, so the
 * compiler refuses a call that skipped the check.
 */
export type Admin = CurrentUser & { readonly [checked]: true };

export function assertAdmin(user: CurrentUser | null): Admin {
  if (checkAccess(user, ["ADMIN"]) !== "allowed") throw new Error("Not an admin");
  return user as Admin;
}

/** Call at the top of every admin page and action. Others are sent to sign in or see "not found". */
export const requireAdmin = async () => assertAdmin(await requireRole("ADMIN"));
