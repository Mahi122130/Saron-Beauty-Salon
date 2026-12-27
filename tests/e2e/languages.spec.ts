import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import am from "../../messages/am.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import om from "../../messages/om.json" with { type: "json" };

const messages = { en, am, om };
const PAGES = ["", "/sign-in", "/register", "/forgot-password", "/reset-password?token=x", "/verify-email", "/nothing-here"];

for (const locale of ["en", "am", "om"] as const) {
  test(`${locale}: every page fits, is accessible and is fully translated`, async ({ page }) => {
    for (const path of PAGES) {
      const response = await page.goto(`/${locale}${path}`);
      expect(response?.status(), path).toBe(path === "/nothing-here" ? 404 : 200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("h1")).toHaveCount(1);
      // next-intl prints the key, such as "Auth.signIn", when a text is missing.
      expect(await page.locator("body").innerText()).not.toMatch(/\b(Common|Home|Auth|Errors|Form\w+)\.\w+/);

      // At the end of the page the booking bar is shown and covers nothing. Elsewhere it can lie over part of a
      // link that is about to scroll clear, which axe reports as a target that is too small.
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
      if (test.info().project.name === "mobile") await expect(page.locator(".booking-bar")).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);

      const width = page.viewportSize()!.width;
      for (const w of width < 500 ? [360, width] : [width]) {
        await page.setViewportSize({ width: w, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} at ${w}px`).toBeLessThanOrEqual(0);
      }
    }
  });

  test(`${locale}: metadata, services and form errors are translated`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await expect(page).toHaveTitle(messages[locale].Home.metaTitle);
    for (const l of ["en", "am", "om"]) {
      await expect(page.locator(`link[rel=alternate][hreflang=${l}]`)).toHaveAttribute("href", new RegExp(`/${l}$`));
    }
    await expect(page.locator("#services li")).toHaveCount(6);
    await expect(page.locator("#services li:visible")).toHaveCount(4);
    await page.locator("#services summary").click();
    await expect(page.locator("#services li:visible")).toHaveCount(6);
    await expect(page.locator("#stylists").getByText(messages[locale].Home.sample, { exact: true })).toHaveCount(3);
    await page.goto(`/${locale}/register`);
    await page.locator("main form button").click();
    await expect(page.locator("#name-error")).toHaveText(messages[locale].FormErrors.nameRequired);
    await expect(page.locator("#name")).toBeFocused();
  });
}

test("Home is honest about photos and booking, and Book now is always in reach", async ({ page }) => {
  for (const locale of ["en", "am", "om"] as const) {
    await page.goto(`/${locale}`);
    const t = messages[locale];
    await expect(page.getByText(t.Home.photoNote)).toBeVisible();
    await expect(page.locator("#visit")).toContainText(t.Home.visitBody);
    await expect(page.locator("main form")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
    if (test.info().project.name === "mobile") {
      await expect(page.getByRole("link", { name: t.Common.bookNow }).last()).toBeInViewport();
    }
    await page.getByRole("link", { name: t.Common.bookNow }).last().click();
    await expect(page.locator("#visit a[href^='tel:']")).toBeInViewport();
    await expect(page.locator("#visit a[href^='https://wa.me/']")).toBeInViewport();
  }
});

test("the mobile menu covers the screen, holds the focus and leads to a section", async ({ page }) => {
  test.skip(test.info().project.name !== "mobile", "the menu is for small screens");
  await page.goto("/en");
  const open = page.getByRole("button", { name: en.Common.menu, exact: true });
  await open.click();
  const menu = page.getByRole("dialog");
  expect(await menu.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await menu.getByRole("link", { name: en.Common.stylists }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator("#stylists h2")).toBeInViewport();
});

test("the language switcher keeps the page and remembers the choice", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/register");
  await page.locator("header summary").click();
  await page.locator("header details").getByRole("link", { name: "አማርኛ" }).click();
  await expect(page).toHaveURL(/\/am\/register$/);
  await expect(page.locator("h1")).toHaveText(am.Auth.register);
  await page.goto("/");
  await expect(page).toHaveURL(/\/am$/);
  const cookie = (await page.context().cookies()).find((c) => c.name === "NEXT_LOCALE");
  expect(cookie!.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 24 * 3600);
});

test("a new visitor gets the language of their browser", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ locale: "am-ET", baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/am$/);
  await context.close();
});

test("security headers are present and test sites stay out of search results", async ({ request }) => {
  const response = await request.get("/en");
  expect(response.headers()).toMatchObject({ "x-frame-options": "DENY", "x-content-type-options": "nosniff" });
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(response.headers()["x-powered-by"]).toBeUndefined();
  expect(await response.text()).toContain('name="robots" content="noindex');
  expect((await request.get("/en/reset-password?token=x")).headers()["referrer-policy"]).toBe("no-referrer");
});
