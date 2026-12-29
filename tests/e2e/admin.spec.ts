import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import en from "../../messages/en.json" with { type: "json" };
import { ADMIN_STATE, check, freshDay, linkFromEmail, messages, phone, runJobs, signIn, times, type Locale } from "./helpers";
import { E2E_PASSWORD } from "./password";

const { Admin, FormStatus } = en;
test.use({ storageState: ADMIN_STATE }); // see admin.setup.ts
/** Somebody else, who is not signed in. */
const STRANGER = { cookies: [], origins: [] };

const send = (page: Page, text: string) => page.locator("main form").getByRole("button", { name: text, exact: true }).click();
/** Opens an explanation and then confirms it. */
async function confirm(page: Page, label: string, button: string) {
  await page.locator("main summary").getByText(label, { exact: true }).click();
  await page.locator("details[open] form").getByRole("button", { name: button, exact: true }).click();
}
const notice = (page: Page, text: string) => expect(page.locator("main").getByText(text, { exact: true })).toBeVisible();

/** Books as the salon and ends on the page of the visit. */
async function bookForClient(page: Page, { service = "hair-colouring", stylist = "alem", day, name, number = phone(), locale = "en" as Locale }: { service?: string; stylist?: string; day: string; name: string; number?: string; locale?: Locale }) {
  await page.goto(`/${locale}/book?service=${service}&stylist=${stylist}&date=${day}`);
  await times(page).first().click();
  await expect(page.getByText(messages[locale].Book.staff)).toBeVisible();
  await page.locator("#name").fill(name);
  await page.locator("#phone").fill(number);
  await page.locator("main form button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/admin/bookings/[0-9a-f-]{36}\\?notice=booked$`));
}

const PAGES = [
  ["", "/bookings", "/payments", "/clients", "/services", "/services/new"],
  ["/stylists", "/stylists/new", "/hours", "/time-off"],
  ["/gallery", "/reports", "/settings", "/audit-log"],
];
for (const [i, locale] of (["en", "am", "om"] as const).entries()) {
  for (const [group, paths] of PAGES.entries()) test(`${locale}: every admin page fits, is accessible and is translated (${group + 1})`, async ({ page }) => {
    for (const path of paths) {
      expect((await page.goto(`/${locale}/admin${path}`))?.status(), path).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await check(page, `/admin${path}`);
    }
  });

  test(`${locale}: the salon books, moves and cancels a visit and returns what was paid`, async ({ page }) => {
    const t = messages[locale].Admin;
    const name = `Phone client ${randomUUID().slice(0, 8)}`;
    await bookForClient(page, { day: freshDay(16 + i), name, locale });
    await notice(page, t.notice.booked);
    await expect(page.getByText(t.bookings.linkIntro)).toBeVisible();
    await check(page, "visit");

    await page.getByRole("link", { name: t.bookings.move }).click();
    await expect(page.locator("h1")).toHaveText(t.bookings.moveTitle);
    await check(page, "move");
    await page.goto(`${page.url().split("?")[0]}?date=${freshDay(19 + i)}`);
    await times(page).last().click();
    await send(page, t.bookings.moveYes);
    await notice(page, t.notice.moved);

    await page.locator("#amount").fill("many");
    await send(page, t.payments.recordButton);
    await expect(page.locator("#amount-error")).toBeVisible();
    await page.locator("#amount").fill("500");
    await page.locator("#method").selectOption("MOBILE_MONEY");
    await send(page, t.payments.recordButton);
    await notice(page, t.notice.paymentRecorded);
    await expect(page.locator("#amount")).toHaveValue("2000"); // 2,500 ETB less what was paid

    await confirm(page, t.bookings.cancel, t.bookings.cancelYes);
    await notice(page, t.notice.cancelled);
    await expect(page.locator("#payments")).toContainText(t.refund.SALON_CANCELLED);
    await expect(page.locator("#payments")).toContainText(t.refund.byHand);
    await check(page, "cancelled visit");
    await confirm(page, t.refund.handLabel, t.refund.handButton);
    await notice(page, t.notice.refundRecorded);
    await expect(page.locator("#payments")).toContainText(t.payments.REFUNDED);

    await page.goto(`/${locale}/admin/audit-log`);
    await expect(page.locator("main")).toContainText(t.audit.action.payment.refundByHand);
    await expect(page.locator("main")).not.toContainText(name);
    await check(page, "history");
  });
}

test("a deposit goes back through the payment company when the salon cancels", async ({ page, browser, baseURL }) => {
  const name = `Deposit ${randomUUID().slice(0, 8)}`;
  const context = await browser.newContext({ baseURL, storageState: STRANGER });
  const guest = await context.newPage();
  await guest.goto(`/en/book?service=braids&stylist=makeda&date=${freshDay(22)}`);
  await times(guest).first().click();
  await guest.locator("#name").fill(name);
  await guest.locator("#phone").fill(phone());
  await guest.locator("[name=pay][value=deposit]").check();
  await guest.locator("main form button[type=submit]").click();
  await guest.getByRole("button", { name: en.TestCheckout.pay }).click();
  await expect(guest.locator("h1")).toHaveText(en.Visit.confirmedTitle);

  await page.goto(`/en/admin/bookings?q=${encodeURIComponent(name)}`);
  await page.getByRole("link").filter({ hasText: /\d{4}|AM|PM/ }).last().click();
  await expect(page.locator("main dl")).toContainText(name);
  await confirm(page, Admin.bookings.cancel, Admin.bookings.cancelYes);
  await notice(page, Admin.notice.cancelled);

  await page.goto("/en/admin/payments");
  const due = page.locator("main li").filter({ hasText: name }).filter({ has: page.locator("details") });
  await due.locator("summary").getByText(Admin.refund.askLabel).click();
  await check(page, "refund");
  await due.getByRole("button", { name: Admin.refund.askButton }).click();
  await notice(page, Admin.notice.refundAsked);
  await runJobs(page);
  await page.goto("/en/admin/payments");
  await expect(due).toHaveCount(0);
  const lines = page.locator("main li").filter({ hasText: name }); // the deposit, and nothing else
  await expect(lines).toHaveCount(1);
  await expect(lines).toContainText(Admin.payments.REFUNDED);
  await guest.reload();
  await expect(guest.locator("main dl")).toContainText(en.Deposit.refunded);
  await context.close();
});

test("a visit that is over is marked, and that can be taken back", async ({ page }) => {
  await page.goto(`/en/admin/bookings?q=${encodeURIComponent(`Past ${test.info().project.name}`)}`);
  await page.locator("main ul a[href*='/admin/bookings/']").click();
  await page.getByRole("button", { name: Admin.bookings.missed }).click();
  await notice(page, Admin.notice.outcome);
  await expect(page.locator("main")).toContainText(en.Visit.NO_SHOW);
  await page.getByRole("button", { name: Admin.bookings.undo }).click();
  await page.getByRole("button", { name: Admin.bookings.completed }).click();
  await expect(page.locator("main")).toContainText(en.Visit.COMPLETED);
  await check(page, "completed visit");
});

test("two records of one person become one, with the visits of both", async ({ page }) => {
  const [number, mark] = [phone(), randomUUID().slice(0, 8)];
  await bookForClient(page, { day: freshDay(23), name: `Tigist ${mark}`, number });
  await bookForClient(page, { day: freshDay(24), name: `Tigist B ${mark}`, number });
  await page.goto(`/en/admin/clients?q=${number}`);
  await expect(page.locator("main ul a[href*='/admin/clients/']")).toHaveCount(2);
  await page.getByRole("link", { name: `Tigist ${mark}` }).click();
  await expect(page.locator("h1")).toHaveText(`Tigist ${mark}`);
  await page.locator("#notes").fill("Prefers mornings");
  await send(page, en.Account.save);
  await expect(page.locator("main form [role=status]").first()).toHaveText(FormStatus.stored);
  await check(page, "client");
  await page.getByRole("link", { name: `Tigist B ${mark}` }).click();
  await expect(page.locator("h1")).toHaveText(Admin.clients.mergeAsk);
  await check(page, "merge");
  await send(page, Admin.clients.mergeYes);
  await notice(page, Admin.notice.merged);
  await expect(page.locator("main ul a[href*='/admin/bookings/']")).toHaveCount(2);
  await expect(page.locator("#notes")).toHaveValue(/Prefers mornings/);
  await page.goto(`/en/admin/clients?q=${number}`);
  await expect(page.locator("main ul a[href*='/admin/clients/']")).toHaveCount(1);
});

test("time off lists the visits in it first, then takes the time out of the booking page", async ({ page }) => {
  const [day, name] = [freshDay(25), `Affected ${randomUUID().slice(0, 8)}`];
  await bookForClient(page, { day, name });
  await page.goto("/en/admin/time-off");
  const reason = `Training ${randomUUID().slice(0, 8)}`;
  await page.locator("#who").selectOption({ label: "Alem" });
  await page.locator("#fromDate").fill(day);
  await page.locator("#toDate").fill(day);
  await page.locator("#reason").fill(reason);
  await send(page, Admin.timeOff.addButton);
  const warning = page.locator("main [role=alert]").filter({ hasText: Admin.affected.title });
  await expect(warning).toContainText(name);
  await expect(warning).toBeFocused();
  await expect(page.locator("#reason")).toHaveValue(reason);
  await check(page, "affected visits");
  await send(page, Admin.affected.confirm);
  const period = page.locator("main li").filter({ hasText: reason });
  await expect(period).toContainText(name); // it is still booked
  await expect(page.locator("main form [role=status]").last()).toHaveText(FormStatus.stored);

  await page.goto(`/en/book?service=hair-colouring&stylist=alem&date=${day}`);
  await expect(page.locator("h1")).toHaveText(en.Book.chooseTime);
  await expect(page.locator(`main a[href*='date=${day}'][href*='time=']`)).toHaveCount(0);

  await page.goto("/en/admin/time-off");
  await period.locator("summary").click();
  await period.getByRole("button", { name: Admin.timeOff.removeYes }).click();
  await notice(page, Admin.notice.removed);
  await expect(period).toHaveCount(0);
});

test("a photo of the salon replaces the stock photo of a service", async ({ page, request }) => {
  const name = test.info().project.name === "mobile" ? "Hair treatment" : "Haircut and styling";
  const buffer = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: "#b0627e" } }).jpeg().toBuffer();
  await page.goto("/en/admin/services");
  await page.locator("main").getByRole("link", { name }).click();
  await expect(page.locator("h1")).toHaveText(name);
  await page.locator("#photo").setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await send(page, Admin.save);
  await expect(page.locator("#photo-error")).toHaveText(en.FormErrors.photoInvalid);
  // Too large to send, and not a picture that could be made smaller.
  await page.locator("#photo").setInputFiles({ name: "film.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(6_000_000, 1) });
  const answer = page.waitForResponse((r) => r.request().method() === "POST");
  await send(page, Admin.save);
  expect((await answer).status()).toBe(200); // a form over the limit would get a 413
  await expect(page.locator("#photo-error")).toHaveText(en.FormErrors.photoInvalid);
  await page.locator("#photo").setInputFiles({ name: "salon.jpg", mimeType: "image/jpeg", buffer });
  await send(page, Admin.save);
  await expect(page.locator("main form [role=status]")).toHaveText(FormStatus.stored);
  await expect(page.getByAltText(Admin.photo.now)).toBeVisible();
  await check(page, "service with photo");

  await page.goto("/en/services");
  const photo = page.locator("main article").filter({ hasText: name }).locator("img");
  const source = decodeURIComponent((await photo.getAttribute("src"))!);
  const path = /\/api\/media\/[\w.-]+/.exec(source)![0];
  const file = await request.get(path);
  expect(file.headers()["content-type"]).toBe("image/webp");
  expect((await sharp(await file.body()).metadata()).width).toBeLessThanOrEqual(1800);
  expect((await request.get("/api/media/..%2F..%2Fpackage.json")).status()).toBe(404);

  await page.goto("/en/admin/services");
  await page.locator("main").getByRole("link", { name }).click();
  await page.locator("#removePhoto").check();
  await send(page, Admin.save);
  await expect(page.locator("main form [role=status]")).toHaveText(FormStatus.stored);
  await expect.poll(async () => (await request.get(path)).status()).toBe(404);
});

test("a gallery photo needs consent and a description, and can be deleted for good", async ({ page }) => {
  const mark = randomUUID().slice(0, 8);
  const buffer = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#7a2e4d" } }).png().toBuffer();
  await page.goto("/en/admin/gallery");
  await page.locator("#photo").setInputFiles({ name: "braids.png", mimeType: "image/png", buffer });
  await send(page, Admin.gallery.addButton);
  await expect(page.locator("#consent-error")).toBeVisible();
  await page.locator("#consent").check();
  for (const locale of ["en", "am", "om"]) await page.locator(`#alt_${locale}`).fill(`Braids ${mark}`);
  await page.locator("#isVisible").uncheck(); // the public pages are being tested at the same time
  await send(page, Admin.gallery.addButton);
  await expect(page.locator("main form [role=status]").first()).toHaveText(FormStatus.stored);
  await page.locator("main ul a[href*='/admin/gallery/']").filter({ has: page.getByAltText(`Braids ${mark}`) }).or(page.getByRole("link", { name: `Braids ${mark}` })).first().click();
  await expect(page).toHaveURL(/\/admin\/gallery\/.+/);
  await check(page, "gallery photo");
  await confirm(page, Admin.gallery.remove, Admin.gallery.removeYes);
  await notice(page, Admin.notice.removed);
  await page.goto("/en/gallery");
  await expect(page.getByAltText(`Braids ${mark}`)).toHaveCount(0);
});

test("a stylist gets a sign-in by email and sees only their own schedule", async ({ page, browser, baseURL, request }) => {
  const [name, email] = [`Stylist ${randomUUID().slice(0, 8)}`, `stylist-${randomUUID()}@example.com`];
  await page.goto("/en/admin/stylists/new");
  await page.locator("#isActive").uncheck(); // the public pages are being tested at the same time
  for (const locale of ["en", "am", "om"]) {
    await page.locator(`#name_${locale}`).fill(name);
    await page.locator(`#bio_${locale}`).fill("For a test.");
  }
  await send(page, Admin.save);
  await notice(page, Admin.notice.added);
  await page.locator("#accountEmail").fill("admin@example.com");
  await send(page, Admin.stylists.accountCreate);
  await expect(page.locator("#accountEmail-error")).toHaveText(en.FormErrors.emailUnusable);
  await page.locator("#accountEmail").fill(email);
  await send(page, Admin.stylists.accountCreate);
  await notice(page, Admin.notice.accountCreated);

  const context = await browser.newContext({ baseURL, storageState: STRANGER });
  const own = await context.newPage();
  await own.goto(await linkFromEmail(request, email, en.Emails.reset.subject));
  await own.locator("#password").fill(E2E_PASSWORD);
  await own.locator("main form button[type=submit]").click();
  await expect(own.getByRole("status")).toHaveText(en.FormStatus.passwordChanged);
  await signIn(own, email);
  await expect(own).toHaveURL(/\/en\/stylist$/);
  await expect(own.locator("h1")).toHaveText(en.Stylist.title);

  await confirm(page, Admin.stylists.accountRemove, Admin.stylists.accountRemoveYes);
  await notice(page, Admin.notice.accountRemoved);
  await own.goto("/en/stylist");
  await expect(own).toHaveURL(/\/en\/sign-in$/);
  await context.close();
});

test("a stylist sees their visit without the phone number, and no page of the admin", async ({ page, browser, baseURL }) => {
  const [day, name, number] = [freshDay(26), `Seen ${randomUUID().slice(0, 8)}`, phone()];
  await bookForClient(page, { day, name, number });
  const visit = new URL(page.url()).pathname;
  const other = `Not seen ${randomUUID().slice(0, 8)}`;
  await bookForClient(page, { day, name: other, service: "braids", stylist: "nardos" });

  const context = await browser.newContext({ baseURL, storageState: STRANGER });
  const own = await context.newPage();
  await signIn(own, "alem@example.com");
  await expect(own).toHaveURL(/\/en\/stylist$/);
  for (const view of ["", "&view=week"]) {
    await own.goto(`/en/stylist?date=${day}${view}`);
    await expect(own.locator("main")).toContainText(name);
    await expect(own.locator("main")).not.toContainText(other);
    expect(await own.locator("main").innerText()).not.toContain(number.slice(-3));
    await check(own, `schedule${view}`);
  }
  for (const path of [visit, `${visit}/move`, ...PAGES.flat().map((p) => `/en/admin${p}`)]) {
    expect((await own.goto(path))?.status(), path).toBe(404);
  }
  await context.close();
});

test("saving the hours and settings without a change says that they are saved", async ({ page }) => {
  await page.goto("/en/admin/hours");
  await send(page, Admin.save);
  await expect(page.locator("main form [role=status]")).toHaveText(FormStatus.stored);
  await page.goto("/en/admin/settings");
  await page.locator("#phone").fill("12");
  await send(page, Admin.save);
  await expect(page.locator("#phone-error")).toBeVisible();
  await expect(page.locator("#phone")).toBeFocused();
  await page.reload();
  await send(page, Admin.save);
  await expect(page.locator("main form [role=status]").first()).toHaveText(FormStatus.stored);
});

test("a client's details are deleted when asked, but not while a visit is coming", async ({ page }) => {
  const [name, number] = [`Forget ${randomUUID().slice(0, 8)}`, phone()];
  await bookForClient(page, { day: freshDay(27), name, number });
  const visit = new URL(page.url()).pathname;
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.locator("h1")).toHaveText(name);
  await confirm(page, Admin.clients.eraseLabel, Admin.clients.eraseYes);
  await notice(page, Admin.notice.eraseRefused);
  await expect(page.locator("h1")).toHaveText(name);
  await page.goto(visit);
  await confirm(page, Admin.bookings.cancel, Admin.bookings.cancelYes);
  await notice(page, Admin.notice.cancelled);
  await page.locator("main dl a[href*='/admin/clients/']").click();
  await expect(page.locator("h1")).toHaveText(name);
  await confirm(page, Admin.clients.eraseLabel, Admin.clients.eraseYes);
  await notice(page, Admin.notice.erased);
  await check(page, "deleted client");
  for (const path of [new URL(page.url()).pathname, visit, `/en/admin/clients?q=${number}`, "/en/admin/audit-log"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(name);
  }
});
