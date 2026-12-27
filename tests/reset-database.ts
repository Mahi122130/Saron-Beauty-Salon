import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { Client } from "pg";

/** Applies the real migrations (creating the database if needed), then empties every table. */
export async function resetDatabase(url: string) {
  const prisma = createRequire(import.meta.url).resolve("prisma/build/index.js");
  execFileSync(process.execPath, [prisma, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ["ignore", "ignore", "inherit"],
  });
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ tables: string }>(
      `SELECT string_agg(format('%I', tablename), ', ') AS tables FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    await client.query(`TRUNCATE ${rows[0]!.tables} CASCADE`);
  } finally {
    await client.end();
  }
}
