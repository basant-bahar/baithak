import { test } from "../support/test";
import { expect } from "@playwright/test";
import { fillConcert } from "../support/forms";
import { id, createdConcertId } from "./ids.json";

test.afterEach(async ({ request }) => {
  await expect(await request.post("/reset")).toBeOK();
});

test("home renders without a featured concert when the schedule is empty", async ({ page, request }) => {
  const headers = { "x-empty-calendar": "true" };
  await expect(await request.post("/reset", { headers })).toBeOK();
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
  await expect(main).not.toContainText("Evening Ragas");
});

test("concert picker uses quarter hours and rolls the end date across midnight", async ({ page }) => {
  await page.goto("/admin/concerts/edit/new");
  for (const field of ["Start", "End"]) {
    await expect(page.getByLabel(field + " hour")).toHaveValue("5");
    await expect(page.getByLabel(field + " AM/PM")).toHaveValue("PM");
    const minutes = page.getByLabel(field + " minute");
    await expect(minutes).toHaveValue("00");
    await expect(minutes.getByRole("option")).toHaveText(["00", "15", "30", "45"]);
  }
  await page.getByLabel("Start date").fill("2027-01-31");
  await page.getByLabel("Start hour").selectOption("11");
  await page.getByLabel("Start minute").selectOption("45");
  await expect(page.getByLabel("End date")).toHaveValue("2027-02-01");
  await expect(page.getByLabel("End hour")).toHaveValue("2");
  await expect(page.getByLabel("End minute")).toHaveValue("45");
  await expect(page.getByLabel("End AM/PM")).toHaveValue("AM");
});

test("saving a concert refreshes the previously opened list and calendar", async ({ page }) => {
  await page.goto("/concerts/calendar");
  const cards = page.locator('main a[href^="/concerts/"]');
  await expect(cards).toHaveCount(1);
  const navbar = page.locator(".navbar");
  await navbar.getByText("Admin", { exact: true }).click();
  await navbar.getByRole("menuitem", { name: "Concerts", exact: true }).click();
  await expect(page.getByRole("main")).toContainText("Evening Ragas");
  await page.getByRole("link", { name: "Add Concert" }).click();
  const save = page.getByRole("button", { name: "Save" });
  await expect(save).toBeDisabled();
  await fillConcert(page, "Morning Ragas");
  await save.click();
  await expect(page).toHaveURL("/admin/concerts");
  await expect(page.getByRole("listitem").filter({ hasText: "Morning Ragas" })).toBeVisible();
  await navbar.getByRole("link", { name: "Concert Calendar", exact: true }).click();
  await expect(cards).toHaveCount(2);
  await page.locator(`main a[href="/concerts/${createdConcertId}"]`).click();
  await expect(page.getByRole("main")).toContainText("Morning Ragas");
});

test("RSVP enforces the ticket limit and confirms a valid submission", async ({ page }) => {
  await page.goto(`/concerts/rsvp/${id}`);
  const submit = page.getByRole("button", { name: "Rsvp", exact: true });
  const tickets = page.getByPlaceholder("Rsvps");
  await expect(submit).toBeDisabled();
  await tickets.fill("9");
  await expect(submit).toBeDisabled();
  await tickets.fill("2");
  await submit.click();
  await expect(page.getByText(/Thanks for your RSVP/)).toBeVisible();
});
