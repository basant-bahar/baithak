import { setSession } from "../support/session";
import { test } from "../support/test";
import { expect } from "@playwright/test";

test("sign-up callback lands on the home concert", async ({ page }) => {
  await page.goto("/signup");
  await page.getByRole("link", { name: "Continue sign up" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("main")).toContainText("Evening Ragas");
});

test("sign-in keeps the requested page and its query string", async ({ page }) => {
  const target = "/about/history?source=menu&section=artists";
  await page.goto("/signin?redirectUrl=" + encodeURIComponent(target));
  await page.getByRole("link", { name: "Continue sign in" }).click();
  await expect(page).toHaveURL(target);
});

test("members cannot visit any admin section", async ({ page }) => {
  await setSession(page, "member");
  for (const section of [
    "advisory", "artists", "authUsers", "concerts", "memberships",
    "notifications", "rsvps", "subscriptions", "venues",
  ]) {
    await page.goto("/admin/" + section);
    await expect(page).toHaveURL("/signin?redirectUrl=" + encodeURIComponent("/admin/" + section));
    await expect(page.locator(".navbar").getByText("Admin", { exact: true })).toHaveCount(0);
  }
});
test("process-auth syncs the user and returns to the requested page", async ({ page }) => {
  await page.goto("/process-auth?redirectUrl=/memberships/manage");
  await expect(page).toHaveURL(/\/memberships\/manage$/);
  await expect(page.getByText("Manage Membership")).toBeVisible();
});

for (const path of ["/admin/concerts", "/memberships/manage"]) {
  test(`signed-out access to ${path} redirects to sign-in`, async ({ page }) => {
    await setSession(page, "signedOut");
    await page.goto(path);
    await expect(page).toHaveURL("/signin?redirectUrl=" + encodeURIComponent(path));
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
}

test("protected pages preserve query parameters through sign-in", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("signedOut", "1"));
  const target = "/memberships/manage?source=menu&section=details";
  await page.goto(target);
  await expect(page).toHaveURL("/signin?redirectUrl=" + encodeURIComponent(target));
  await page.evaluate(() => localStorage.removeItem("signedOut"));
  await page.getByRole("link", { name: "Continue sign in" }).click();
  await expect(page).toHaveURL(target);
  await expect(page.getByRole("main")).toContainText("Manage Membership");
});

for (const destination of ["https://example.invalid", "//example.invalid", "/..//example.invalid"]) {
  test(`authentication callback rejects ${destination}`, async ({ page }) => {
    await page.goto("/process-auth?redirectUrl=" + encodeURIComponent(destination));
    await expect(page).toHaveURL("/");
  });
}
