import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import am from "../../messages/am.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import om from "../../messages/om.json" with { type: "json" };

const messages = { en, am, om };
const PUBLIC = ["", "/services", "/stylists", "/gallery", "/about", "/contact", "/book", "/privacy", "/terms"];
const PAGES = [...PUBLIC, "/sign-in", "/register", "/forgot-password", "/reset-password?token=x", "/verify-email", "/nothing-here"];

// Four pages to a test, so that no single test comes near the time limit.
const GROUPS = [0, 4, 8, 12].map((i) => PAGES.slice(i, i + 4));
for (const locale of ["en", "am", "om"] as const) {
  for (const [group, paths] of GROUPS.entries()) test(`${locale}: every page fits, is accessible and is fully translated (${group + 1})`, async ({ page }) => {
    for (const path of paths) {
      const response = await page.goto(`/${locale}${path}`);
      expect(response?.status(), path).toBe(path === "/nothing-here" ? 404 : 200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("h1")).toHaveCount(1);
      // next-intl prints the key, such as "Auth.signIn", when a text is missing.
      expect(await page.locator("body").innerText()).not.toMatch(/\b(Common|Home|Salon|Services|Stylists|Gallery|About|Contact|Book|Visit|Legal|Privacy|Terms|Auth|Errors|Form\w+)\.\w+/);

      // Nothing lies over a link when a page opens, nor at its end, where the booking bar is shown. In between, the
      // bar can cover part of a link that is about to scroll clear, which axe reports as a target that is too small.
      const opened = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
      expect(opened.violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
      if (test.info().project.name === "mobile" && path !== "/book") await expect(page.locator(".booking-bar")).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);

      const width = page.viewportSize()!.width;
      for (const w of width < 500 ? [360, width] : [768, 1024, 1274, width, 1536, 1920]) {
        await page.setViewportSize({ width: w, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} at ${w}px`).toBeLessThanOrEqual(0);
        const flat = await page.locator(".frame:visible").evaluateAll((all) => all.filter((e) => e.clientHeight < 100).length);
        expect(flat, `collapsed photos on ${path} at ${w}px`).toBe(0);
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
    await expect(page.locator("#stylists h3")).toHaveCount(4);
    await page.goto(`/${locale}/register`);
    await page.locator("main form button[type=submit]").click();
    await expect(page.locator("#name-error")).toHaveText(messages[locale].FormErrors.nameRequired);
    await expect(page.locator("#name")).toBeFocused();
  });
}

test("Book now is always in reach and leads to the booking page", async ({ page }) => {
  for (const locale of ["en", "am", "om"] as const) {
    await page.goto(`/${locale}`);
    const t = messages[locale];
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
    if (test.info().project.name === "mobile") {
      await expect(page.getByRole("link", { name: t.Common.bookNow }).last()).toBeInViewport();
    }
    await page.getByRole("link", { name: t.Common.bookNow }).last().click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/book$`));
    await expect(page.locator("h1")).toHaveText(t.Book.chooseService);
    await expect(page.locator("main a[href^='tel:']")).toBeVisible();
    await expect(page.locator("main a[href^='https://wa.me/']")).toBeVisible();
    await expect(page.locator(".booking-bar")).toBeHidden();
  }
});

test("the buttons above the services on Home show one kind at a time", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("button", { name: en.Home.filterCare }).click();
  await expect(page.locator("#services li")).toHaveCount(2);
  await expect(page.getByRole("button", { name: en.Home.filterCare })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: en.Home.filterAll }).click();
  await expect(page.locator("#services li")).toHaveCount(6);
  await page.locator("#services li a").nth(2).click();
  await expect(page).toHaveURL(/\/en\/book\?service=/);
});

test("the gallery shows one kind of photo at a time", async ({ page }) => {
  await page.goto("/en/gallery");
  await expect(page.locator("main .frame")).toHaveCount(13);
  await page.getByRole("button", { name: en.Gallery.bridal }).click();
  await expect(page.locator("main .frame")).toHaveCount(3);
});

test("See all services opens the Services page with every service", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: en.Home.allServices }).click();
  await expect(page).toHaveURL(/\/en\/services$/);
  await expect(page.locator("main article")).toHaveCount(6);
  await expect(page.locator("main article").first()).toContainText("500 ETB");
});

test("Privacy and Terms are marked as drafts, and Terms says what the photos are", async ({ page }) => {
  for (const locale of ["en", "am", "om"] as const) {
    for (const path of ["privacy", "terms"]) {
      await page.goto(`/${locale}/${path}`);
      await expect(page.getByText(messages[locale].Legal.draftBody)).toBeVisible();
    }
    await expect(page.locator("#changes")).toContainText("4");
    // The license of the salon photo on About asks for this credit.
    await page.goto(`/${locale}/terms`);
    await expect(page.locator("#photos")).toContainText(messages[locale].Terms.body7);
    await expect(page.locator("#photos").getByRole("link", { name: "Shixart1985" })).toBeVisible();
    await expect(page.locator("#photos").getByRole("link", { name: "CC BY 2.0" })).toBeVisible();
  }
});

test("every link inside the site leads somewhere", async ({ page, request }) => {
  const links = new Set<string>();
  for (const path of PUBLIC) {
    await page.goto(`/en${path}`);
    for (const href of await page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) links.add(href);
  }
  expect(links.size).toBeGreaterThan(30);
  for (const href of links) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    const id = href.split("#")[1];
    if (id) expect(await response.text(), href).toContain(`id="${id}"`);
  }
});

test("the mobile menu covers the screen, holds the focus and leads to a page", async ({ page }) => {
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
  await expect(page.locator("h1")).toHaveText(en.Stylists.title);
});

test("a small laptop gets the full menu, on one line, in every language", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "the full menu is for larger screens");
  await page.setViewportSize({ width: 1274, height: 600 });
  for (const locale of ["en", "am", "om"] as const) {
    await page.goto(`/${locale}`);
    await expect(page.locator("header nav").first()).toBeVisible();
    await expect(page.getByRole("button", { name: messages[locale].Common.menu, exact: true })).toBeHidden();
    expect((await page.locator("header").boundingBox())!.height, locale).toBeLessThan(100);
  }
});

test("the language switcher keeps the page and remembers the choice", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/register");
  await page.locator("header summary").last().click();
  await page.locator("header").getByRole("link", { name: "አማርኛ" }).click();
  await expect(page).toHaveURL(/\/am\/register$/);
  await expect(page.locator("h1")).toHaveText(am.Auth.register);
  await page.goto("/");
  await expect(page).toHaveURL(/\/am$/);
  const cookie = (await page.context().cookies()).find((c) => c.name === "NEXT_LOCALE");
  expect(cookie!.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 24 * 3600);
});

test("a visitor chooses the colour of the site, and it stays on every page and in every language", async ({ page }) => {
  await page.goto("/en");
  const html = page.locator("html");
  const button = (name: string) => page.locator("footer").getByRole("button", { name });
  await expect(html).toHaveAttribute("data-colour", "pink");
  await expect(button(en.Common.pink)).toHaveAttribute("aria-pressed", "true");
  for (const colour of ["purple", "green", "blue"] as const) {
    await button(en.Common[colour]).click();
    await expect(html).toHaveAttribute("data-colour", colour);
    await expect(button(en.Common[colour])).toHaveAttribute("aria-pressed", "true");
    const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(violations.map((v) => `${colour} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  }
  await page.locator("footer").getByRole("link", { name: "አማርኛ" }).click();
  await expect(page).toHaveURL(/\/am$/);
  await expect(html).toHaveAttribute("data-colour", "blue");
  await page.goto("/om/services");
  await expect(html).toHaveAttribute("data-colour", "blue");
  await expect(button(om.Common.blue)).toHaveAttribute("aria-pressed", "true");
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
  // The language links are in the page. A second list in the headers would contradict them.
  expect(response.headers().link ?? "").not.toContain("hreflang");
  const html = await response.text();
  expect(html).toContain('name="robots" content="noindex');
  const data = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)![1]!);
  expect(data).toMatchObject({ "@type": "HairSalon", name: en.Common.salonName });
  expect(JSON.stringify(data)).not.toMatch(/251|telephone|openingHours|price/i);
  expect(await (await request.get("/robots.txt")).text()).not.toContain("Sitemap");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<url>");
  expect((await request.get("/en/reset-password?token=x")).headers()["referrer-policy"]).toBe("no-referrer");
});

test("an open page asks for fresh content by itself when the salon opens or closes", async ({ page }) => {
  await page.clock.install();
  await page.goto("/en/contact");
  await expect(page.locator("svg[data-open]")).toBeVisible();
  const fresh = page.waitForRequest((request) => new URL(request.url()).pathname === "/en/contact" && request.headers()["rsc"] === "1");
  await page.clock.runFor("24:00:00"); // every day has at least one change, so this passes it whatever the time is now
  expect((await (await fresh).response())!.status()).toBe(200);
});
