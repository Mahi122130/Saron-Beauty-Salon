import "server-only";
import { createHmac } from "node:crypto";
import { getDb } from "./db";
import { getEnv } from "./env";

export type RateLimitRule = { window: number; max: number };

/** Counts one attempt in a fixed window. A single statement, so parallel requests cannot slip past. */
export async function consumeRateLimit(key: string, rule: RateLimitRule) {
  const db = getDb();
  // Keys contain IP addresses and emails, so only a keyed hash is stored.
  const hashed = createHmac("sha256", getEnv().BETTER_AUTH_SECRET).update(`rate:${key}`).digest("base64url");
  const [row] = await db.$queryRaw<{ count: number; retryAfter: number }[]>`
    INSERT INTO "RateLimit" AS r ("key", "count", "expiresAt")
    VALUES (${hashed}, 1, now() + make_interval(secs => ${rule.window}::double precision))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."expiresAt" <= now() THEN 1 ELSE r."count" + 1 END,
      "expiresAt" = CASE WHEN r."expiresAt" <= now() THEN EXCLUDED."expiresAt" ELSE r."expiresAt" END
    RETURNING "count", GREATEST(1, CEIL(EXTRACT(EPOCH FROM "expiresAt" - now())))::int AS "retryAfter"`;
  if (!row) throw new Error("Rate limit query returned no row");
  const allowed = row.count <= rule.max;
  return { allowed, retryAfter: allowed ? null : row.retryAfter };
}

/** The reverse proxy must set this header itself and discard any value sent by the browser. */
export function clientIp(headers: Headers) {
  const value = headers.get("x-forwarded-for")?.trim();
  if (!value || value.includes(",")) return "unknown";
  if (!value.includes(":") || value.includes(".")) return value;
  // One IPv6 connection has countless addresses of its own. Its first half names the connection.
  const [head = "", tail] = value.split("%")[0]!.toLowerCase().split("::");
  const [front, back] = [head, tail ?? ""].map((part) => part.split(":").filter(Boolean));
  const groups = tail === undefined ? front! : [...front!, ...Array(Math.max(0, 8 - front!.length - back!.length)).fill("0"), ...back!];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
