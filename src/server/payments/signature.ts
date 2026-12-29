import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const signBody = (secret: string, body: string) => createHmac("sha256", secret).update(body).digest("hex");

export function sameText(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}
