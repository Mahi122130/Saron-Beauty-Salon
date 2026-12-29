/** Prepares an empty database with sample data, then runs the production build against it. */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { resetDatabase } from "../reset-database";
import { testDatabaseUrl } from "../test-env";
import { E2E_JOB_SECRET, E2E_PASSWORD } from "./password";

const port = process.env.E2E_PORT!;
Object.assign(process.env, {
  APP_ENV: "test",
  APP_URL: `http://localhost:${port}`,
  DATABASE_URL: testDatabaseUrl("E2E_DATABASE_URL", "_e2e"),
  BETTER_AUTH_SECRET: "end-to-end-test-secret-end-to-end-test",
  PAYMENT_MODE: "mock",
  JOB_SECRET: E2E_JOB_SECRET,
  UPLOAD_DIR: "test-results/uploads",
  // An IP address, because the mail library asks the network DNS server even for "localhost". A short loss of
  // the internet connection then stopped the emails these tests wait for.
  SMTP_HOST: "127.0.0.1",
  // Never the real mail account that .env may hold.
  SMTP_PORT: process.env.E2E_SMTP_PORT ?? "11025",
  SMTP_SECURE: "false",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
});

await resetDatabase(process.env.DATABASE_URL!);
const { seedBusinessData, seedSampleUsers } = await import("../../src/server/seed");
await seedBusinessData();
await seedSampleUsers(E2E_PASSWORD);
const db = (await import("../../src/server/db")).getDb();
await db.siteSettings.update({ where: { id: 1 }, data: { depositsEnabled: true } });

// Visits that are over, one for each project, because nobody can book in the past.
const { createBooking } = await import("../../src/server/booking/create");
const { addDays, addisDate } = await import("../../src/lib/slots");
const service = await db.service.findUniqueOrThrow({ where: { slug: "wash-and-blow-dry" } });
const { id: stylistId } = await db.stylist.findUniqueOrThrow({ where: { slug: "chaltu" } });
for (const [i, project] of ["mobile", "desktop"].entries()) {
  const made = await createBooking({
    requestId: randomUUID(), serviceId: service.id, stylistId, date: addDays(addisDate(new Date()), -1), minutes: (11 + i) * 60, priceSantim: service.priceSantim,
    name: `Past ${project}`, phone: "+251911000100", locale: "en", now: new Date(Date.now() - 7 * 86_400_000),
  });
  if (!made.ok) throw new Error(`The past visit was refused: ${made.reason}`);
}
await db.$disconnect();

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "start", "-p", port], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill());
