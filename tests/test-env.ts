import "dotenv/config";

/** Tests erase their database, so the name must say that it is a test database. */
export function testDatabaseUrl(variable: "TEST_DATABASE_URL" | "E2E_DATABASE_URL", suffix: "_test" | "_e2e") {
  const url = process.env[variable];
  if (!url) throw new Error(`${variable} is not set. See .env.example.`);
  if (!new URL(url).pathname.endsWith(suffix)) throw new Error(`${variable} must name a database ending in ${suffix}.`);
  return url;
}
