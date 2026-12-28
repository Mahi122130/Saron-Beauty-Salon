import "server-only";

/** Lets the browser that made a booking see its confirmation. Holds the private link's signed token. */
export const VISIT_COOKIE = "saron_visit";
export const VISIT_COOKIE_AGE = 24 * 60 * 60;
