import { assertAdmin } from "@/server/admin/access";
import { getDb } from "@/server/db";

/** The admin from the sample accounts, checked in the same way as on the website. */
export const sampleAdmin = async () => assertAdmin(await getDb().user.findUniqueOrThrow({ where: { email: "admin@example.com" } }));
