import "server-only";
import { getDb } from "./db";
import { getEnv, type AppEnv } from "./env";

/** Ties a new database to this environment, and refuses a database that belongs to another one. */
export async function claimDatabase(appEnv: AppEnv) {
  await getDb().databaseInfo.createMany({ data: { id: 1, appEnv }, skipDuplicates: true });
  const info = await getDb().databaseInfo.findUniqueOrThrow({ where: { id: 1 } });
  if (info.appEnv !== appEnv) {
    throw new Error(`This database belongs to "${info.appEnv}", but APP_ENV is "${appEnv}".`);
  }
}

export async function assertSafeStartup() {
  await claimDatabase(getEnv().APP_ENV);
}
