import { getAuth } from "@/server/auth/auth";

/**
 * The link in the email that confirms an address. It is the only part of Better Auth that is open to the web:
 * everything else goes through src/server/auth/actions.ts, which also limits attempts for each account.
 */
export const GET = (request: Request) => getAuth().handler(request);
