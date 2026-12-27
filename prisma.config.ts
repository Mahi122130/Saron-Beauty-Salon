import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Empty is allowed so that `prisma generate` works without a database.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
