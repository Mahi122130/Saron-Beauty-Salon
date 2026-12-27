import { getDb } from "@/server/db";
import { logError } from "@/server/log";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch (error) {
    logError("health.database", error);
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
