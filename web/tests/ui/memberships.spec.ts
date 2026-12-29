import { test } from "../support/test";
import { expect } from "@playwright/test";

test("membership summary opens on demand", async ({ page }) => {
  await page.goto("/admin/memberships");
  const total = page.getByText("Total active memberships");
  await expect(total).toBeHidden();
  await page.getByRole("button", { name: "Membership Summary" }).click();
  await expect(total).toBeVisible();
});

test("membership CSV and desk printout include the listed member", async ({ page }) => {
  await page.goto("/admin/memberships");
  const main = page.getByRole("main");
  const pendingDownload = page.waitForEvent("download");
  await main.getByRole("button", { name: "Download CSV" }).click();
  const download = await pendingDownload;
  expect(download.suggestedFilename()).toBe("memberships.csv");
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const csv = Buffer.concat(chunks).toString();
  expect(csv).toContain("First Name,Last Name,Email");
  expect(csv).toContain("Anita,Rao,admin@example.test,,1,Individual");
  const print = page.waitForEvent("popup");
  await main.getByRole("button", { name: "Desk Printout" }).click();
  await expect((await print).getByText("Rao Anita")).toBeVisible();
});
