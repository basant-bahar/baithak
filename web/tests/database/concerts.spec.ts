import { test } from "./fixtures";
import { expect } from "@playwright/test";
import { year } from "./seed.cjs";
import { fillConcert } from "../support/forms";

test("concert creation, editing and deletion persist across page reloads", async ({ page }) => {
  await page.goto("/admin/concerts");
  const main = page.getByRole("main");
  const rows = main.getByRole("listitem").filter({ hasText: /^(Morning|Sunday) Ragas \(/ });
  await main.getByRole("link", { name: "Add Concert" }).click();
  const title = page.getByPlaceholder("Title", { exact: true });
  await fillConcert(page, "Morning Ragas", `${year}-06-15`);
  const save = main.getByRole("button", { name: "Save" });
  await save.click();
  await expect(page).toHaveURL("/admin/concerts");
  await expect(rows).toContainText("Morning Ragas (Anita Rao)");
  await page.reload();
  await expect(rows).toContainText("Morning Ragas");
  await rows.getByRole("link", { name: "Edit" }).click();
  await expect(title).toHaveValue("Morning Ragas");
  await expect(page.getByLabel("Start minute")).toHaveValue("15");
  await expect(page.getByLabel("Start AM/PM")).toHaveValue("AM");
  await title.fill("Sunday Ragas");
  await save.click();
  await expect(page).toHaveURL("/admin/concerts");
  await expect(rows).toContainText("Sunday Ragas");
  const edit = await rows.getByRole("link", { name: "Edit" }).getAttribute("href");
  const id = edit!.split("/").pop();
  await page.goto("/concerts/calendar");
  await main.locator(`a[href="/concerts/${id}"]`).click();
  await expect(main).toContainText("Sunday Ragas");
  await expect(main).toContainText("Lotus Hall");
  const navbar = page.locator(".navbar");
  await navbar.getByText("Admin", { exact: true }).click();
  await navbar.getByRole("menuitem", { name: "Concerts", exact: true }).click();
  await rows.getByRole("button", { name: "Delete" }).click();
  await expect(rows).toHaveCount(0);
  await navbar.getByRole("link", { name: "Concert Calendar", exact: true }).click();
  await expect(main.locator('a[href^="/concerts/"]').first()).toBeVisible();
  await expect(main.locator(`a[href="/concerts/${id}"]`)).toHaveCount(0);
  await page.goto("/admin/concerts");
  await page.reload();
  await expect(main.getByRole("list")).toBeAttached();
  await expect(rows).toHaveCount(0);
});

for (const [date, expectedUTC] of [
  ["2026-01-15", "2026-01-16T01:00:00Z"], // PST
  ["2026-07-15", "2026-07-16T00:00:00Z"], // PDT
]) {
  test(`New York admin saves and reopens 5 PM California time on ${date}`, async ({ page }) => {
    await page.goto("/admin/concerts");
    expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe("America/New_York");
    const main = page.getByRole("main");
    await main.getByRole("link", { name: "Add Concert" }).click();
    await fillConcert(page, "Pacific Evening", date);
    await page.getByLabel("Start hour").selectOption("5");
    await page.getByLabel("Start minute").selectOption("00");
    await page.getByLabel("Start AM/PM").selectOption("PM");
    await main.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL("/admin/concerts");

    // Open a fresh document so the editor must read the saved record from Exograph.
    const row = main.getByRole("listitem").filter({ hasText: "Pacific Evening" });
    const edit = await row.getByRole("link", { name: "Edit" }).getAttribute("href");
    const read = page.waitForResponse(response =>
      response.request().method() === "POST" &&
      response.url().endsWith("/graphql") &&
      response.request().postDataJSON()?.operationName === "getConcert"
    );
    await page.goto(edit!);
    const { data } = await (await read).json();
    expect(data.concert.title).toBe("Pacific Evening");
    // Exograph returns UTC in a LocalDateTime field without a timezone suffix.
    expect(Date.parse(data.concert.startTime + "Z")).toBe(Date.parse(expectedUTC));
    await expect(page.getByLabel("Start date")).toHaveValue(date);
    await expect(page.getByLabel("Start hour")).toHaveValue("5");
    await expect(page.getByLabel("Start minute")).toHaveValue("00");
    await expect(page.getByLabel("Start AM/PM")).toHaveValue("PM");
  });
}
