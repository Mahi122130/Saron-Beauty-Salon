import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getEnv } from "../env";

const sign = (id: string, version: number) =>
  createHmac("sha256", getEnv().BETTER_AUTH_SECRET).update(`manage:${id}.${version}`).digest("base64url");

/** The secret part of a private link. Never store or log it: it can always be made again from the booking. */
export const manageToken = (booking: { id: string; manageTokenVersion: number }) =>
  `${booking.id}.${booking.manageTokenVersion}.${sign(booking.id, booking.manageTokenVersion)}`;

/** Which booking a token opens, or null if it was not made by this website. The version must still be compared. */
export function readManageToken(token: string) {
  const match = /^([\w-]{1,64})\.([1-9]\d{0,8})\.([\w-]{43})$/.exec(token);
  if (!match) return null;
  const [id, version] = [match[1]!, Number(match[2])];
  return timingSafeEqual(Buffer.from(match[3]!), Buffer.from(sign(id, version))) ? { id, version } : null;
}

export const manageUrl = (locale: string, token: string) => `${getEnv().APP_URL}/${locale}/manage/${token}`;
