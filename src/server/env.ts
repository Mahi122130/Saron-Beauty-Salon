import "server-only";
import { z } from "zod";

export const APP_ENVS = ["development", "test", "demo", "live"] as const;
export type AppEnv = (typeof APP_ENVS)[number];
export type PaymentMode = "disabled" | "mock" | "chapa";

const ALLOWED_PAYMENT_MODES: Record<AppEnv, readonly PaymentMode[]> = {
  development: ["disabled", "mock", "chapa"],
  test: ["disabled", "mock", "chapa"],
  demo: ["disabled", "mock"],
  live: ["disabled", "chapa"],
};

const optional = z
  .string()
  .optional()
  .transform((v) => v || undefined);

const schema = z
  .object({
    // A missing or misspelt value gets the strictest rules.
    APP_ENV: z.enum(APP_ENVS).catch("live"),
    APP_URL: z.url({ protocol: /^https?$/ }).transform((u) => u.replace(/\/+$/, "")),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    PAYMENT_MODE: optional.pipe(z.enum(["disabled", "mock", "chapa"]).default("disabled")),
    CHAPA_SECRET_KEY: optional,
    CHAPA_WEBHOOK_SECRET: optional,
    JOB_SECRET: optional.pipe(z.string().min(32).optional()),
    UPLOAD_DIR: optional.pipe(z.string().default("./uploads")),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().positive(),
    SMTP_SECURE: z.stringbool().default(false),
    SMTP_USER: optional,
    SMTP_PASSWORD: optional,
    MAIL_FROM: z.string().min(1),
  })
  .superRefine((env, ctx) => {
    if (!ALLOWED_PAYMENT_MODES[env.APP_ENV].includes(env.PAYMENT_MODE)) {
      ctx.addIssue({
        code: "custom",
        path: ["PAYMENT_MODE"],
        message: `"${env.PAYMENT_MODE}" is not allowed when APP_ENV is "${env.APP_ENV}"`,
      });
    }
    if (env.PAYMENT_MODE === "chapa" && !(env.CHAPA_SECRET_KEY && env.CHAPA_WEBHOOK_SECRET)) {
      ctx.addIssue({ code: "custom", path: ["CHAPA_SECRET_KEY"], message: "Chapa keys are required" });
    }
    if (env.APP_ENV === "live" && env.CHAPA_SECRET_KEY?.startsWith("CHASECK_TEST")) {
      ctx.addIssue({ code: "custom", path: ["CHAPA_SECRET_KEY"], message: "a test key cannot be used on the live site" });
    }
    if (env.APP_ENV === "live" && !env.JOB_SECRET) {
      ctx.addIssue({ code: "custom", path: ["JOB_SECRET"], message: "is required on the live site" });
    }
    if (env.APP_ENV === "live" && !env.APP_URL.startsWith("https://")) {
      ctx.addIssue({ code: "custom", path: ["APP_URL"], message: "must use https on the live site" });
    }
  });

export type Env = z.output<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  // Names and reasons only: values may be secrets.
  const problems = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  throw new Error(`Invalid environment settings\n- ${problems.join("\n- ")}`);
}

let cached: Env | undefined;

/** Read on first use, so that building the app needs no secrets. */
export function getEnv(): Env {
  return (cached ??= parseEnv(process.env));
}
