import { afterAll } from "vitest";
import { testDatabaseUrl } from "../test-env";

Object.assign(process.env, {
  APP_ENV: "test",
  APP_URL: "http://localhost:3100",
  DATABASE_URL: testDatabaseUrl("TEST_DATABASE_URL", "_test"),
  BETTER_AUTH_SECRET: "integration-test-secret-integration-test",
  PAYMENT_MODE: "disabled",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1",
  MAIL_FROM: "test@example.com",
});

afterAll(async () => {
  const { getDb } = await import("@/server/db");
  await getDb().$disconnect();
});
