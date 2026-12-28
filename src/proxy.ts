import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Languages only. Access control lives in the pages and server functions themselves.
export default createMiddleware(routing);

// Addresses with a dot are files and are left alone, except private links, whose tokens contain dots.
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)", "/:locale(en|am|om)/manage/:path*"] };
