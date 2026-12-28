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
    // Test data may be lost. On Docker for Windows a commit sometimes waited more than a second for the disk, so
    // that a booking took longer than a browser test waits. Applies to new connections, in this database only.
    await client.query(`DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET synchronous_commit = off', current_database()); END $$`);
    const { rows } = await client.query<{ tables: string }>(
      `SELECT string_agg(format('%I', tablename), ', ') AS tables FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    await client.query(`TRUNCATE ${rows[0]!.tables} CASCADE`);
  } finally {
    await client.end();
  }
}
