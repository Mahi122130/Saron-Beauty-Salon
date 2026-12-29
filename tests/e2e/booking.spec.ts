import { expect, test, type Page } from "@playwright/test";
import en from "../../messages/en.json" with { type: "json" };
import { check, freshDay, MAIL, messages, phone, runJobs, times } from "./helpers";

async function book(page: Page, { day, stylist = "any", locale = "en" as "en" | "am" | "om", name = "Almaz Test", note = "" }: { day: string; stylist?: string; locale?: "en" | "am" | "om"; name?: string; note?: string }) {
  await page.goto(`/${locale}/book?service=braids&stylist=${stylist}&date=${day}`);
  await times(page).first().click();
  await page.locator("#name").fill(name);
  await page.locator("#phone").fill(phone());
  await page.locator("#note").fill(note);
  await page.locator("main form button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/book/confirmation/[2-9A-Z]{7}$`));
}

for (const [i, locale] of (["en", "am", "om"] as const).entries()) {
  test(`${locale}: a guest chooses a service, stylist and time, and is told what is missing`, async ({ page }) => {
    const { Book, FormErrors } = messages[locale];
    await page.goto(`/${locale}/book`);
    await expect(page.locator("h1")).toHaveText(Book.chooseService);
    await check(page, "service");
    await page.locator("main a[href*='service=braids']").click();
    await expect(page.locator("h1")).toHaveText(Book.chooseStylist);
    await expect(page.locator("h1")).toBeFocused();
    await expect(page.locator("main a[href*='stylist=alem']")).toHaveCount(0); // does not do braids
    await check(page, "stylist");
    await page.locator("main a[href*='stylist=nardos']").click();
    await expect(page.locator("h1")).toHaveText(Book.chooseTime);
    await check(page, "time");
    await page.goto(`/${locale}/book?service=braids&stylist=nardos&date=${freshDay(10 + i)}`);
    await times(page).first().click();
    await expect(page.locator("h1")).toHaveText(Book.yourDetails);

    await page.locator("main form button[type=submit]").click();
    await expect(page.locator("#name-error")).toHaveText(FormErrors.nameRequired);
    await expect(page.locator("#phone-error")).toHaveText(FormErrors.phoneInvalid);
    await expect(page.locator("#name")).toBeFocused();
    await check(page, "details");
  });

  test(`${locale}: a guest books, moves and cancels a visit`, async ({ page }) => {
    const { Visit } = messages[locale];
    await book(page, { day: freshDay(i), stylist: "nardos", locale, name: "Almaz <b>Test</b>", note: "Thin braids" });
    await expect(page.locator("h1")).toHaveText(Visit.confirmedTitle);
    await expect(page.locator("main")).toContainText("Almaz <b>Test</b>");
    await expect(page.getByText(Visit.noMessages)).toBeVisible();
    await expect(page.locator(".booking-bar")).toBeHidden();
    await check(page, "confirmation");
    const link = await page.getByLabel(Visit.linkLabel).inputValue();

    await page.goto(link);
    await check(page, "manage");
    await page.getByRole("link", { name: Visit.move }).click();
    await expect(page.locator("h1")).toHaveText(Visit.moveTitle);
    await check(page, "reschedule");
    await page.goto(`${link}/reschedule?date=${freshDay(i + 3)}`);
    const chosen = await times(page).last().locator("span").first().innerText();
    await times(page).last().click();
    await expect(page.getByRole("button", { name: Visit.moveConfirm })).toBeVisible();
    await check(page, "confirm move");
    await page.getByRole("button", { name: Visit.moveConfirm }).click();
    await expect(page.getByText(Visit.moved)).toBeVisible();
    await expect(page.locator("main dl")).toContainText(chosen);

    await page.locator("main summary").click();
    await page.getByRole("button", { name: Visit.cancelYes }).click();
    await expect(page.locator("main dl")).toContainText(Visit.CANCELLED);
    await expect(page.getByRole("link", { name: Visit.move })).toHaveCount(0);
    await check(page, "cancelled");
  });
}

for (const [i, locale] of (["en", "am", "om"] as const).entries()) {
  test(`${locale}: a guest pays a deposit after a failed try, gets an email and cancels in time`, async ({ page }) => {
    const { Deposit, TestCheckout, Visit, VisitEmails, FormErrors } = messages[locale];
    const email = `deposit-${Math.random().toString(36).slice(2)}@example.com`;
    await page.goto(`/${locale}/book?service=braids&stylist=makeda&date=${freshDay(13 + i)}`);
    await times(page).first().click();
    await expect(page.getByRole("radio")).toHaveCount(2);
    await expect(page.locator("[name=pay][value=salon]")).toBeChecked();
    await expect(page.getByText(Deposit.salonCancels)).toBeVisible();
    await page.locator("#name").fill("Almaz Test");
    await page.locator("#phone").fill(phone());
    await page.locator("#email").fill("not an address");
    await page.locator("[name=pay][value=deposit]").check();
    await page.locator("main form button[type=submit]").click();
    await expect(page.locator("#email-error")).toHaveText(FormErrors.emailInvalid);
    await expect(page.locator("[name=pay][value=deposit]")).toBeChecked();
    await check(page, "details with deposit");
    await page.locator("#email").fill(email);
    await page.locator("main form button[type=submit]").click();

    await expect(page.locator("h1")).toHaveText(TestCheckout.title);
    await check(page, "test checkout");
    await page.getByRole("button", { name: TestCheckout.fail }).click();
    await expect(page.locator("h1")).toHaveText(Deposit.waitingTitle);
    await expect(page.getByText(Deposit.paymentFailed)).toBeVisible();
    await check(page, "waiting for the deposit");
    await page.locator("main form button[type=submit]").click();
    await page.getByRole("button", { name: TestCheckout.pay }).click();
    await expect(page.locator("h1")).toHaveText(Visit.confirmedTitle);
    await expect(page.locator("main dl")).toContainText(Deposit.paid);
    await expect(page.getByText(Visit.emailComes)).toBeVisible();

    await runJobs(page);
    let id = "";
    await expect.poll(async () => {
      const found = (await (await page.request.get(`${MAIL}/api/v1/search?query=to:${email}`)).json()) as { messages: { ID: string; Subject: string }[] };
      id = found.messages[0]?.ID ?? "";
      return found.messages.map((m) => m.Subject.split(/[:፦]/)[0]);
    }).toEqual([VisitEmails.booked.subject.split(/[:፦]/)[0]]);
    const { Text } = (await (await page.request.get(`${MAIL}/api/v1/message/${id}`)).json()) as { Text: string };
    const link = /https?:\/\/\S+\/manage\/\S+/.exec(Text)![0];
    expect(link).toContain(`/${locale}/manage/`);

    await page.goto(link);
    await page.locator("main summary").click();
    await expect(page.getByText(Deposit.cancelReturns.split("{amount}")[1]!.trim())).toBeVisible();
    await check(page, "cancel with deposit");
    await page.getByRole("button", { name: Visit.cancelYes }).click();
    await expect(page.locator("main dl")).toContainText(Visit.CANCELLED);
    await expect(page.locator("main dl")).toContainText(Deposit.refundDue);
  });
}

test("the job address answers only with its secret", async ({ request }) => {
  expect((await request.post("/api/jobs")).status()).toBe(404);
  expect((await request.post("/api/jobs", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(404);
  expect((await request.post("/api/webhooks/mock-chapa", { data: { event: "charge.success", tx_ref: "x" } })).status()).toBe(401);
  expect((await request.post("/api/webhooks/chapa", { data: {} })).status()).toBe(404); // no keys here
});

test("two people choose the same time: the second is told and offered other times", async ({ page, browser, baseURL }) => {
  const day = freshDay(7);
  const other = await (await browser.newContext({ baseURL })).newPage();
  for (const p of [page, other]) {
    await p.goto(`/en/book?service=braids&stylist=nardos&date=${day}`);
    await times(p).first().click();
    await p.locator("#name").fill("Almaz Test");
    await p.locator("#phone").fill(phone());
  }
  await page.locator("main form button[type=submit]").click();
  await expect(page.locator("h1")).toHaveText(en.Visit.confirmedTitle);
  await other.locator("main form button[type=submit]").click();
  await expect(other.locator("main").getByRole("alert")).toHaveText(en.Book.taken);
  await expect(times(other).first()).toBeVisible();
  await other.context().close();
});

test("the reference alone shows nothing, and says the same whether or not it exists", async ({ page, browser, baseURL }) => {
  await book(page, { day: freshDay(8), name: "Private Person" });
  const url = page.url();
  await page.reload();
  await expect(page.locator("main")).toContainText("Private Person");
  const context = await browser.newContext({ baseURL });
  const stranger = await context.newPage();
  const see = async (address: string) => {
    await stranger.goto(address);
    await expect(stranger.locator("h1")).toHaveText(en.Visit.lockedTitle);
    return stranger.locator("main").innerText();
  };
  expect(await see(url)).toBe(await see("/en/book/confirmation/2222222"));
  await stranger.goto("/en/manage/wrong.1.link");
  await expect(stranger.locator("h1")).toHaveText(en.Visit.invalidTitle);
  await context.close();
});

test("private pages send no referrer and stay out of search results, and the cookie is hidden from scripts", async ({ page, request }) => {
  await book(page, { day: freshDay(9) });
  const link = await page.getByLabel(en.Visit.linkLabel).inputValue();
  for (const address of [page.url(), link, `${link}/reschedule`]) {
    const response = await request.get(address);
    expect(response.headers()["referrer-policy"], "referrer").toBe("no-referrer");
    expect(await response.text()).toContain('name="robots" content="noindex');
  }
  const cookie = (await page.context().cookies()).find((c) => c.name === "saron_visit")!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
});

test("the card on Home opens the booking with its choices, also without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/en");
  const card = page.locator("#book-card");
  await card.locator("[name=service]").selectOption("braids");
  await card.locator("[name=part]").selectOption("afternoon");
  await card.getByRole("button").click();
  await expect(page).toHaveURL(/service=braids&stylist=any&date=&part=afternoon$/);
  await expect(page.locator("h1")).toHaveText(en.Book.chooseTime);
  await expect(page.getByRole("heading", { name: en.Book.afternoon })).toBeVisible();
  await expect(page.getByRole("heading", { name: en.Book.morning })).toHaveCount(0);
  await context.close();
});

test("addresses that make no sense still open the booking page", async ({ page }) => {
  for (const query of ["service=nothing", "service=braids&stylist=alem", "service=braids&stylist=any&date=2027-02-31&time=99:99", "service=a&service=b"]) {
    const response = await page.goto(`/en/book?${query}`);
    expect(response!.status(), query).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
  }
});
