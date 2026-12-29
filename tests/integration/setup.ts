import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { testDatabaseUrl } from "../test-env";

const uploads = mkdtempSync(join(tmpdir(), "saron-uploads-"));
Object.assign(process.env, {
  APP_ENV: "test",
  APP_URL: "http://localhost:3100",
  DATABASE_URL: testDatabaseUrl("TEST_DATABASE_URL", "_test"),
  BETTER_AUTH_SECRET: "integration-test-secret-integration-test",
  PAYMENT_MODE: "disabled",
  UPLOAD_DIR: uploads,
  SMTP_HOST: "localhost",
  SMTP_PORT: "1",
  MAIL_FROM: "test@example.com",
});

afterAll(async () => {
  const { getDb } = await import("@/server/db");
  await getDb().$disconnect();
  rmSync(uploads, { recursive: true, force: true });
});
