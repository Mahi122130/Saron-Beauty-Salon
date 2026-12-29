import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import am from "../../messages/am.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import om from "../../messages/om.json" with { type: "json" };
import { addDays, addisDate } from "../../src/lib/slots";
import { E2E_JOB_SECRET, E2E_PASSWORD } from "./password";

export const messages = { en, am, om };
export type Locale = keyof typeof messages;
export const MAIL = process.env.MAILPIT_URL ?? "http://localhost:18025";
export const ADMIN_STATE = `test-results/${process.env.E2E_RUN}-admin.json`;
const KEYS = /\b(Common|Book|Visit|Salon|Auth|FormErrors|FormStatus|Admin|Stylist|Account)\.\w+/;

/** The tests run side by side on one calendar, so each takes days of its own, counted from tomorrow. */
export const freshDay = (offset: number) => addDays(addisDate(new Date()), 1 + offset * 2 + (test.info().project.name === "mobile" ? 0 : 1));
export const phone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;

/** Nothing untranslated, no accessibility faults, and nothing wider than the screen. */
export async function check(page: Page, name: string) {
  await expect(page).toHaveTitle(/\S/); // it arrives just after the content when a link was followed
  expect(await page.locator("body").innerText(), name).not.toMatch(KEYS);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${name} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  const size = page.viewportSize()!;
  for (const width of size.width < 500 ? [360, size.width] : [768, 1274, size.width]) {
    await page.setViewportSize({ ...size, width });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} at ${width}px`).toBeLessThanOrEqual(0);
  }
}

export const times = (page: Page) => page.locator("main a[href*='time=']");

/** What the scheduler does every minute. */
export async function runJobs(page: Page) {
  const response = await page.request.post("/api/jobs", { headers: { Authorization: `Bearer ${E2E_JOB_SECRET}` } });
  expect(response.status()).toBe(200);
}

export async function signIn(page: Page, email: string, password = E2E_PASSWORD, locale: Locale = "en") {
  await page.goto(`/${locale}/sign-in`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("main form button[type=submit]").click();
}

/** Reads the newest message for an address from the local mail catcher. */
export async function linkFromEmail(request: APIRequestContext, to: string, subject: string) {
  let id = "";
  await expect
    .poll(async () => {
      const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
      const { messages } = await (await request.get(`${MAIL}/api/v1/search?query=${query}`)).json();
      id = messages[0]?.ID ?? "";
      return id;
    }, { timeout: 15_000 })
    .not.toBe("");
  const { Text } = await (await request.get(`${MAIL}/api/v1/message/${id}`)).json();
  return /http\S+/.exec(Text)![0];
}
