import "server-only";
import { createHash } from "node:crypto";
import { getDb } from "../db";
import { logError } from "../log";
import { checkPayment } from "./deposits";
import { providerNamed } from "./provider";
import { checkRefund } from "./refunds";

const MAX_BYTES = 64 * 1024;
const answer = (status: number) => new Response(null, { status });

/** A webhook only says "look again": the result is always read from the provider itself. */
export async function receiveWebhook(name: string, request: Request) {
  const provider = providerNamed(name);
  if (!provider) return answer(404);
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return answer(413);
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BYTES) return answer(413);
  const message = provider.parseWebhook(body, request.headers);
  if (!message) return answer(401);

  const db = getDb();
  // The message itself is not kept, because it holds the client's name and phone number.
  const key = { provider: provider.name, dedupeKey: createHash("sha256").update(body).digest("hex") };
  await db.webhookEvent.createMany({ data: { ...key, event: message.event, txRef: message.txRef }, skipDuplicates: true });
  const where = { provider_dedupeKey: key };
  const event = await db.webhookEvent.findUniqueOrThrow({ where });
  if (event.processedAt) return answer(200);
  try {
    const payment = message.txRef ? await db.payment.findUnique({ where: { txRef: message.txRef }, select: { id: true, status: true } }) : null;
    if (payment?.status === "REFUND_DUE") await checkRefund(payment.id);
    else if (payment) await checkPayment(message.txRef!);
    await db.webhookEvent.update({ where, data: { processedAt: new Date(), error: payment ? null : "UNKNOWN_PAYMENT" } });
    return answer(200);
  } catch (error) {
    logError("webhook", error);
    await db.webhookEvent.update({ where, data: { error: (error as Error).name.slice(0, 100) } });
    return answer(500); // the provider will send it again
  }
}
