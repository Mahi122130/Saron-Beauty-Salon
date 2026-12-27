/** Creates an admin account. Asks for the details, or reads ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD. */
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "../src/lib/password";
import { createUserWithPassword } from "../src/server/auth/create-user";
import { getDb } from "../src/server/db";
import { getEnv } from "../src/server/env";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = async (name: string, question: string) => process.env[name] ?? (await rl.question(question));

const input = z
  .object({
    email: z.email(),
    name: z.string().trim().min(1),
    password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
  })
  .safeParse({
    email: await ask("ADMIN_EMAIL", "Email: "),
    name: await ask("ADMIN_NAME", "Name: "),
    password: await ask("ADMIN_PASSWORD", `Password (at least ${PASSWORD_MIN} characters, shown as you type): `),
  });
rl.close();

if (!input.success) {
  console.error(z.prettifyError(input.error));
  process.exitCode = 1;
} else if (getEnv().APP_ENV === "live" && /@example\.(com|org|net)$/i.test(input.data.email)) {
  console.error("Use a real email address on the live site.");
  process.exitCode = 1;
} else if (await getDb().user.findUnique({ where: { email: input.data.email.toLowerCase() } })) {
  console.error("An account with this email already exists. Nothing was changed.");
  process.exitCode = 1;
} else {
  await createUserWithPassword({ ...input.data, role: "ADMIN" });
  console.log("Admin account created.");
}
await getDb().$disconnect();
