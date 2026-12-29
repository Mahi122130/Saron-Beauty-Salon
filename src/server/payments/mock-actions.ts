"use server";

import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "../db";
import { getEnv } from "../env";
import { finishMockCharge } from "./mock";

const outcomes = z.enum(["success", "failed"]);

/** The two buttons of the test checkout. */
export async function finishTestPayment(rawTxRef: string, rawOutcome: "success" | "failed") {
  if (getEnv().PAYMENT_MODE !== "mock") notFound();
  const txRef = z.string().max(100).parse(rawTxRef);
  const charge = await getDb().mockCharge.findUnique({ where: { txRef } });
  if (!charge) notFound();
  await finishMockCharge(txRef, outcomes.parse(rawOutcome));
  redirect(charge.returnUrl);
}
