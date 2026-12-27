import { resetDatabase } from "../reset-database";
import { testDatabaseUrl } from "../test-env";

export default async function setup() {
  await resetDatabase(testDatabaseUrl("TEST_DATABASE_URL", "_test"));
}
