import type { Page } from "@playwright/test";

export async function fillConcert(page: Page, title: string, date?: string) {
  await page.getByPlaceholder("Title", { exact: true }).fill(title);
  if (date) await page.getByLabel("Start date").fill(date);
  await page.getByLabel("Start hour").selectOption("10");
  await page.getByLabel("Start minute").selectOption("15");
  await page.getByLabel("Start AM/PM").selectOption("AM");
  await page.locator("select").filter({ hasText: "Lotus Hall" }).selectOption({ label: "Lotus Hall" });
  const row = page.locator("main .form-row").filter({ hasText: "--Artist--" });
  await row.locator("select").filter({ hasText: "--Artist--" }).selectOption({ label: "Anita Rao" });
  await row.locator("select").filter({ hasText: "--Instrument--" }).selectOption("Voice");
  await row.locator("svg").click();
}

export async function submitMailingList(page: Page, action: string, email: string) {
  await page.goto("/subscriptions");
  await page.getByPlaceholder("Enter email address").fill(email);
  await page.getByRole("button", { name: action, exact: true }).click();
}
