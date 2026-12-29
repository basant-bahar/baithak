import { test } from "../support/test";
import { expect } from "@playwright/test";

import { year } from "../support/reference.cjs";

for (const [menu, item, path, content] of [
  ["About", "About Us", "/about", "About us"],
  ["About", "History", "/about/history", "Your organization history"],
  ["About", "Contact Us", "/about/contact-us/email", "ContactUs email"],
  ["About", "Featured Artists", "/about/featured-artists/ab", "Anita Rao"],
  ["About", "Past Concerts", "/about/past-concerts/" + (year - 1), "Past Concerts"],
  ["Memberships", "Information", "/memberships/info", "Your membership info page"],
  ["Memberships", "Manage/Signup", "/memberships/manage", "Manage Membership"],
]) {
  test(`${menu} menu opens ${item} and Home returns to the concert`, async ({ page }) => {
    await page.goto("/");
    const nav = page.locator(".navbar");
    await nav.getByText(menu, { exact: true }).click();
    await nav.getByRole("menuitem", { name: item, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("main")).toContainText(content);
    await nav.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("main")).toContainText("Evening Ragas");
  });
}

test("mobile drawer opens the mailing list and the footer opens privacy policy", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator('.navbar label[for="sidebar"]').click();
  await page.locator(".drawer-side").getByRole("link", { name: "Mailing List" }).click();
  await expect(page).toHaveURL("/subscriptions");
  await expect(page.locator("#sidebar")).not.toBeChecked();
  await page.locator("footer").getByRole("link", { name: "Privacy Policy" }).click();
  await expect(page).toHaveURL("/privacy-policy");
  await expect(page.getByRole("main")).toContainText("Your Privacy Policy");
});
