import { test } from "./fixtures";
import { winterRecital, firstYear, concerts, year } from "./seed.cjs";
import { setSession } from "../support/session";
import { expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await setSession(page, "signedOut");
});

test("home shows the in-progress concert, artist details and membership link", async ({ page, setTime }) => {
  await setTime(new Date(winterRecital.start + 60000));
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main).toContainText(winterRecital.title);
  await expect(main).toContainText("Tickets: $25");
  await expect(main).toContainText("Members: 15");
  await expect(main).toContainText("Lotus Hall");
  await main.getByRole("link", { name: "Anita Rao" }).click();
  await expect(page).toHaveURL(/\/artists\/[\da-f-]+$/);
  await expect(main.getByRole("heading", { name: "Anita Rao" })).toBeVisible();
  await expect(main.getByRole("img", { name: "Artist photo" })).toHaveJSProperty("naturalWidth", 800);
  await page.goBack();
  await main.getByRole("link", { name: "Membership Page" }).click();
  await expect(page).toHaveURL("/memberships/info");
});

test("artist tabs filter by initial and open a matching artist", async ({ page }) => {
  await page.goto("/about/featured-artists/ab");
  const main = page.getByRole("main");
  const artist = main.getByRole("link", { name: /Anita Rao/ });
  await expect(artist).toBeVisible();
  const photo = artist.getByRole("img");
  await expect(photo).toHaveAttribute("src", /artist-anita-rao\.png$/);
  await expect(photo).toHaveJSProperty("naturalWidth", 800);
  await main.getByRole("link", { name: "CD", exact: true }).click();
  await expect(page).toHaveURL("/about/featured-artists/cd");
  await expect(artist).toHaveCount(0);
  await expect(main.getByRole("link", { name: /Charu Roy/ })).toBeVisible();
  await main.getByRole("link", { name: "AB", exact: true }).click();
  await artist.click();
  await expect(main.getByRole("heading", { name: "Anita Rao" })).toBeVisible();
});

test("archive filters by year and the detail links carry the event and venue", async ({ page }) => {
  const main = page.getByRole("main");
  await page.goto(`/about/past-concerts/${year - 1}`);
  await expect(main.getByRole("heading", { name: "Past Concerts" })).toBeVisible();
  await expect(main).not.toContainText("Winter Recital");
  await page.goto(`/about/past-concerts/${winterRecital.year}`);
  await main.getByRole("link", { name: /Winter Recital/ }).click();
  await expect(page).toHaveURL(`/concerts/${winterRecital.id}`);
  await expect(main).toContainText("Evening of ragas");
  const calendar = await main.locator('a[href*="google.com/calendar/event"]').getAttribute("href");
  const params = new URL(calendar!).searchParams;
  expect(params.get("text")).toBe("Winter Recital");
  expect(params.get("location")).toContain("Lotus Hall");
  await expect(main.locator('a[href*="maps.google.com"]')).toHaveAttribute("href", /Palo Alto/);
});

test("archive tabs switch between complete seasons", async ({ page }) => {
  await page.goto(`/about/past-concerts/${firstYear}`);
  const main = page.getByRole("main");
  const cards = main.locator('a[href^="/concerts/"]');
  for (let y = firstYear; y < year; y++) {
    if (y !== firstYear) await main.getByRole("link", { name: String(y), exact: true }).click();
    await expect(page).toHaveURL(`/about/past-concerts/${y}`);
    const expected = concerts.filter(c => c.year === y && c.publish);
    expect(expected.length).toBeGreaterThanOrEqual(8);
    expect(expected.length).toBeLessThanOrEqual(10);
    await expect(cards).toHaveCount(expected.length);
    const links = await cards.evaluateAll(items => items.map(item => item.getAttribute("href")));
    expect(links.sort()).toEqual(expected.map(c => "/concerts/" + c.id).sort());
  }
});
