import { expect, test } from "@playwright/test";
import { ADMIN_STATE, signIn } from "./helpers";

// Once for the whole run, because sign-ins for one address are limited.
test("the admin signs in", async ({ page }) => {
  await signIn(page, "admin@example.com");
  await expect(page).toHaveURL(/\/en\/admin$/);
  await page.context().storageState({ path: ADMIN_STATE });
});
