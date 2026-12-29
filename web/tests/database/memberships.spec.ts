import { year } from "./seed.cjs";
import { test } from "./fixtures";
import { expect, type Page } from "@playwright/test";

async function addMember(page: Page, firstName: string) {
  await page.goto("/admin/memberships");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Add Membership" }).click();
  await main.getByRole("button", { name: "Yes" }).click();
  await page.getByPlaceholder("Email address").fill(firstName.toLowerCase() + "@example.test");
  await main.getByRole("button", { name: "Find" }).click();
  const save = main.getByRole("button", { name: "Save" });
  await expect(save).toBeDisabled();
  await main.getByRole("combobox").selectOption("Individual");
  await page.getByPlaceholder("First name").fill(firstName);
  await page.getByPlaceholder("Last name").fill("Kapoor");
  await save.click();
  await expect(page).toHaveURL("/admin/memberships");
  await page.reload();
  const row = main.getByRole("listitem").filter({ hasText: firstName + " Kapoor" });
  await expect(row).toContainText("Not paid");
  return row;
}

test("membership: change to family, persist spouse details and remove", async ({ page }) => {
  const row = await addMember(page, "Uma");
  await page.getByRole("searchbox").fill("Uma");
  await row.getByRole("link", { name: "Edit" }).click();
  const type = page.getByRole("main").getByRole("combobox");
  await expect(type).toHaveValue("Individual");
  await expect(page.getByPlaceholder("Spouse Email")).toHaveCount(0);
  await type.selectOption("Family");
  await page.getByPlaceholder("First name").nth(1).fill("Ravi");
  await page.getByPlaceholder("Last name").nth(1).fill("Kapoor");
  await page.getByPlaceholder("Spouse Email").fill("ravi@example.test");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/admin/memberships");
  await page.reload();
  await expect(row).toContainText("Ravi Kapoor");
  await row.getByRole("link", { name: "Edit" }).click();
  await expect(type).toHaveValue("Family");
  await expect(page.getByPlaceholder("Spouse Email")).toHaveValue("ravi@example.test");
  await page.goBack();
  await row.getByRole("button", { name: "Delete" }).click();
  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("main").getByRole("list")).toBeAttached();
  await expect(row).toHaveCount(0);
});

test("membership: notes leave expiry unchanged and payments extend it", async ({ page }) => {
  const row = await addMember(page, "Neha");
  await row.getByRole("link", { name: "Edit" }).click();
  const main = page.getByRole("main");
  const post = main.getByRole("button", { name: "Post Payment/Info" });
  const save = main.getByRole("button", { name: "Save" });
  const date = main.locator('input[type="date"]');
  await post.click();
  await main.getByRole("checkbox").uncheck();
  await expect(date).toHaveCount(0);
  await page.getByPlaceholder("Payment note").fill("Requested renewal");
  await save.click();
  await expect(post).toBeVisible();
  await page.reload();
  await expect(main).toContainText("Not paid");
  await post.click();
  await expect(main).toContainText("Requested renewal");
  await date.fill(`${year}-08-10`);
  await page.getByPlaceholder("Payment note").fill("Renewal received");
  await save.click();
  await expect(post).toBeVisible();
  await page.reload();
  await expect(main).toContainText(`07/31/${year + 1}`);
  await post.click();
  await expect(main).toContainText("Renewal received");
});

test("membership signup without an email finds the new member by name", async ({ page }) => {
  await page.goto("/admin/memberships");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Add Membership" }).click();
  await main.getByRole("button", { name: "No", exact: true }).click();
  await page.getByPlaceholder("First name").fill("Lata");
  await page.getByPlaceholder("Last name").fill("Mehra");
  await main.getByRole("button", { name: "Continue" }).click();
  await main.getByRole("combobox").selectOption("Individual");
  await expect(page.getByPlaceholder("Email address")).toHaveValue("");
  await expect(page.getByPlaceholder("First name")).toHaveValue("Lata");
  await main.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/admin/memberships");
  await main.getByRole("searchbox").fill("Mehra");
  await expect(main.getByRole("listitem")).toContainText("Lata Mehra");
});
