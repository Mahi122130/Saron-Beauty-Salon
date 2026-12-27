import "server-only";
import { getDb } from "./db";

/** Looks the stylist up by the signed-in user, so one stylist can never ask for another's schedule. */
export async function getOwnWorkingHours(userId: string) {
  const stylist = await getDb().stylist.findUnique({
    where: { userId },
    select: {
      hours: {
        orderBy: [{ weekday: "asc" }, { startMin: "asc" }],
        select: { weekday: true, startMin: true, endMin: true },
      },
    },
  });
  return stylist?.hours ?? null;
}
