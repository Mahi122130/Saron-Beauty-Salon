import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import am from "../../messages/am.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import { E2E_PASSWORD } from "./password";

const MAIL = process.env.MAILPIT_URL ?? "http://localhost:18025";

/** Reads the newest message for an address from the local mail catcher. */
async function linkFromEmail(request: APIRequestContext, to: string, subject: string) {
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

async function signIn(page: Page, email: string, password = E2E_PASSWORD, locale = "en") {
  await page.goto(`/${locale}/sign-in`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("main form button").click();
}

test("register in Amharic, confirm, save details, reset the password and sign in again", async ({ page, request }) => {
  const email = `new-${randomUUID()}@example.com`;
  await page.goto("/am/register");
  await page.locator("#name").fill("ሙከራ");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(E2E_PASSWORD);
  await page.locator("main form button").click();
  await expect(page.getByRole("status")).toHaveText(am.FormStatus.registered);

  await page.goto(await linkFromEmail(request, email, am.Emails.verify.subject));
  await expect(page).toHaveURL(/\/am\/verify-email$/);
  await expect(page.locator("h1")).toHaveText(am.Auth.verifiedTitle);

  await signIn(page, email, E2E_PASSWORD, "am");
  await expect(page).toHaveURL(/\/am\/account$/);
  await page.locator("#phone").fill("12345");
  await page.locator("main form button").first().click();
  await expect(page.locator("#phone-error")).toHaveText(am.FormErrors.phoneInvalid);
  await expect(page.locator("#phone")).toHaveValue("12345");
  await page.locator("#phone").fill("0911 234 567");
  await page.locator("main form button").first().click();
  await expect(page.getByRole("status")).toHaveText(am.FormStatus.saved);
  await page.reload();
  await expect(page.locator("#phone")).toHaveValue("+251911234567");
  await page.getByRole("button", { name: am.Auth.signOut }).click();
  await expect(page).toHaveURL(/\/am\/sign-in$/);

  await page.goto("/am/forgot-password");
  await page.locator("#email").fill(email);
  await page.locator("main form button").click();
  await expect(page.getByRole("status")).toHaveText(am.FormStatus.resetRequested);
  await page.goto(await linkFromEmail(request, email, am.Emails.reset.subject));
  await page.locator("#password").fill("a different password");
  await page.locator("main form button").click();
  await expect(page.getByRole("status")).toHaveText(am.FormStatus.passwordChanged);
  await signIn(page, email, E2E_PASSWORD, "am");
  await expect(page.locator("main [role=alert]")).toHaveText(am.FormErrors.credentials);
  await signIn(page, email, "a different password", "am");
  await expect(page).toHaveURL(/\/am\/account$/);
});

test("visitors without an account are sent to sign in", async ({ page }) => {
  for (const path of ["/account", "/admin", "/stylist"]) {
    await page.goto(`/en${path}`);
    await expect(page).toHaveURL(/\/en\/sign-in$/);
  }
});

test("the Amharic schedule also shows the Ethiopian clock", async ({ page }) => {
  await signIn(page, "hanna@example.com", E2E_PASSWORD, "am");
  await expect(page.locator("dd").first()).toContainText("8:30");
  await expect(page.locator("dd").first()).toContainText("ከ2:30 እስከ 1:30");
});

const roles = [
  { email: "client@example.com", home: "/account", title: en.Account.title, forbidden: ["/admin", "/stylist"] },
  { email: "hanna@example.com", home: "/stylist", title: en.Stylist.title, forbidden: ["/admin"] },
  { email: "admin@example.com", home: "/admin", title: en.Admin.title, forbidden: ["/stylist"] },
];
for (const { email, home, title, forbidden } of roles) {
  test(`${email} reaches ${home} and nothing beyond their role`, async ({ page }) => {
    await signIn(page, email);
    await expect(page).toHaveURL(new RegExp(`/en${home}$`));
    await expect(page.locator("h1")).toHaveText(title);
    for (const path of forbidden) {
      expect((await page.goto(`/en${path}`))?.status(), path).toBe(404);
    }
  });
}
