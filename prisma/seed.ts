import "dotenv/config";
import { PASSWORD_MIN } from "../src/lib/password";
import { getDb } from "../src/server/db";
import { getEnv } from "../src/server/env";
import { seedBusinessData, seedSampleUsers } from "../src/server/seed";
import { claimDatabase } from "../src/server/startup";

const { APP_ENV } = getEnv();
await claimDatabase(APP_ENV);
await seedBusinessData();
console.log("Business data is ready.");

if (APP_ENV === "live") {
  console.log("Live site: sample accounts are not created. Use `npm run admin:create`.");
} else {
  const password = process.env.SEED_USER_PASSWORD ?? "";
  if (password.length < PASSWORD_MIN) {
    throw new Error(`Set SEED_USER_PASSWORD to at least ${PASSWORD_MIN} characters.`);
  }
  await seedSampleUsers(password);
  console.log("Sample accounts are ready. The password is SEED_USER_PASSWORD.");
}
await getDb().$disconnect();
