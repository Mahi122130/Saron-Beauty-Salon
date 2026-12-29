import { describe, expect, test } from "vitest";
import { parseEnv } from "@/server/env";

const base = {
  APP_ENV: "development",
  APP_URL: "http://localhost:3100",
  DATABASE_URL: "postgresql://u:p@localhost/x",
  BETTER_AUTH_SECRET: "x".repeat(32),
  SMTP_HOST: "localhost",
  SMTP_PORT: "11025",
  MAIL_FROM: "a@example.com",
};
const live = { ...base, APP_ENV: "live", APP_URL: "https://example.com", JOB_SECRET: "j".repeat(32) };
const chapa = { PAYMENT_MODE: "chapa", CHAPA_SECRET_KEY: "k", CHAPA_WEBHOOK_SECRET: "s" };

describe("payment mode", () => {
  test("live starts normally with payments disabled by default", () => {
    expect(parseEnv(live)).toMatchObject({ APP_ENV: "live", PAYMENT_MODE: "disabled" });
    expect(parseEnv({ ...live, PAYMENT_MODE: "" }).PAYMENT_MODE).toBe("disabled");
  });
  test.each(["development", "test", "demo"])("mock is allowed in %s", (APP_ENV) => {
    expect(parseEnv({ ...base, APP_ENV, PAYMENT_MODE: "mock" }).PAYMENT_MODE).toBe("mock");
  });
  test.each(["live", undefined, "", "prod", "Demo"])("mock is refused when APP_ENV is %s", (APP_ENV) => {
    expect(() => parseEnv({ ...live, APP_ENV, PAYMENT_MODE: "mock" })).toThrow(/"mock" is not allowed when APP_ENV is "live"/);
  });
  test("chapa needs its keys and is refused on the demo site", () => {
    expect(parseEnv({ ...live, ...chapa }).PAYMENT_MODE).toBe("chapa");
    expect(() => parseEnv({ ...live, PAYMENT_MODE: "chapa" })).toThrow(/Chapa keys/);
    expect(() => parseEnv({ ...base, ...chapa, APP_ENV: "demo" })).toThrow(/not allowed/);
  });
});

test("live needs the job secret and refuses a Chapa test key", () => {
  expect(() => parseEnv({ ...live, JOB_SECRET: "" })).toThrow(/JOB_SECRET/);
  expect(() => parseEnv({ ...live, ...chapa, CHAPA_SECRET_KEY: "CHASECK_TEST-abc" })).toThrow(/test key/);
  expect(parseEnv(base).JOB_SECRET).toBeUndefined();
});

test("live needs https, and errors never print secret values", () => {
  expect(() => parseEnv({ ...live, APP_URL: "http://example.com" })).toThrow(/https/);
  expect(() => parseEnv({ ...base, BETTER_AUTH_SECRET: "short-secret" })).toThrow(/^(?![\s\S]*short-secret)/);
});
