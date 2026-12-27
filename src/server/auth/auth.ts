import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { routing, type AppLocale } from "@/i18n/routing";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password";
import { getDb } from "../db";
import { sendAuthEmail } from "../email/auth-emails";
import { getEnv } from "../env";
import { consumeRateLimit } from "../rate-limit";

type WithLocale = { email: string; name: string; locale?: string | null };

const localeOf = (user: WithLocale): AppLocale =>
  routing.locales.find((l) => l === user.locale) ?? routing.defaultLocale;

function createAuth() {
  const env = getEnv();
  const page = (user: WithLocale, path: string) => `${env.APP_URL}/${localeOf(user)}${path}`;

  return betterAuth({
    baseURL: env.APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: prismaAdapter(getDb(), { provider: "postgresql", transaction: true }),
    telemetry: { enabled: false },
    logger: { disabled: true }, // its messages can include email addresses
    user: {
      additionalFields: {
        role: { type: ["CLIENT", "STYLIST", "ADMIN"], defaultValue: "CLIENT", input: false },
        isActive: { type: "boolean", defaultValue: true, input: false },
        locale: { type: [...routing.locales], defaultValue: routing.defaultLocale },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) =>
        sendAuthEmail("reset", user, page(user, `/reset-password?token=${encodeURIComponent(token)}`)),
      // The visitor sees the same page as a new user; only the address owner learns of the account.
      onExistingUserSignUp: async ({ user }) => sendAuthEmail("existing", user, page(user, "/sign-in")),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: async ({ user, url }) => sendAuthEmail("verify", user, url),
    },
    verification: { storeIdentifier: "hashed" },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await getDb().user.findUnique({
              where: { id: session.userId },
              select: { isActive: true },
            });
            return user?.isActive ? undefined : false;
          },
        },
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customStorage: { consume: consumeRateLimit },
      customRules: {
        "/sign-in/*": { window: 300, max: 20 },
        "/sign-up/*": { window: 3600, max: 10 },
        "/request-password-reset": { window: 3600, max: 10 },
        "/reset-password": { window: 3600, max: 10 },
        "/send-verification-email": { window: 3600, max: 10 },
      },
    },
    plugins: [nextCookies()], // must stay last
  });
}


let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  return (auth ??= createAuth());
}
