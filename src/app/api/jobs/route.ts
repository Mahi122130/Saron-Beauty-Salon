import { getEnv } from "@/server/env";
import { runJobs } from "@/server/jobs";
import { sameText } from "@/server/payments/signature";

export const dynamic = "force-dynamic";

/** Called every minute by `npm run jobs`, with the secret from JOB_SECRET. */
export async function POST(request: Request) {
  const { JOB_SECRET } = getEnv();
  if (!JOB_SECRET || !sameText(request.headers.get("authorization") ?? "", `Bearer ${JOB_SECRET}`)) {
    return new Response(null, { status: 404 });
  }
  const { ok, report } = await runJobs();
  return Response.json(report, { status: ok ? 200 : 500 });
}
