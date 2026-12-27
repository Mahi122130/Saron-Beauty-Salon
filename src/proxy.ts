import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Languages only. Access control lives in the pages and server functions themselves.
export default createMiddleware(routing);

export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
