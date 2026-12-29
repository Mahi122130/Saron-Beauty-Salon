import { receiveWebhook } from "@/server/payments/webhook";

export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { chapa: "CHAPA", "mock-chapa": "MOCK_CHAPA" };

export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  return receiveWebhook(NAMES[(await params).provider] ?? "", request);
}
