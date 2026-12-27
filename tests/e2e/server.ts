/** Prepares an empty database with sample data, then runs the production build against it. */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { resetDatabase } from "../reset-database";
import { testDatabaseUrl } from "../test-env";
import { E2E_PASSWORD } from "./password";

const port = process.env.E2E_PORT!;
Object.assign(process.env, {
  APP_ENV: "test",
  APP_URL: `http://localhost:${port}`,
  DATABASE_URL: testDatabaseUrl("E2E_DATABASE_URL", "_e2e"),
  BETTER_AUTH_SECRET: "end-to-end-test-secret-end-to-end-test",
  PAYMENT_MODE: "disabled",
});

await resetDatabase(process.env.DATABASE_URL!);
const { seedBusinessData, seedSampleUsers } = await import("../../src/server/seed");
await seedBusinessData();
await seedSampleUsers(E2E_PASSWORD);
await (await import("../../src/server/db")).getDb().$disconnect();

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "start", "-p", port], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill());
