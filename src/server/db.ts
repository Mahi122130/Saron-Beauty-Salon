import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "./env";

function createClient() {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: getEnv().DATABASE_URL }) });
}

// Kept on globalThis so that development reloads do not open new connection pools.
const store = globalThis as typeof globalThis & { __db?: ReturnType<typeof createClient> };

export function getDb() {
  return (store.__db ??= createClient());
}
