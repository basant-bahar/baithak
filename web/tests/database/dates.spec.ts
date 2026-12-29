import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures";
import { setSession } from "../support/session";
import { concerts, now, year } from "./seed.cjs";

test.beforeEach(async ({ page }) => {
  await setSession(page, "signedOut");
});

const published = concerts.filter(c => c.publish);
const season = published.filter(c => c.year === year);
const draft = concerts.find(c => !c.publish)!;

for (const [scenario, time] of [
  ["on the reference date", +now],
  ["during a private preview", draft.start],
  ["after the last performance", published[published.length - 1].end + 1000],
  ["after the last concert of the year", season[season.length - 1].end + 1000],
] as const) {
  test(`homepage selects the right concert ${scenario}`, async ({ page, setTime }) => {
    await setTime(new Date(time));
    const expected = published.find(c => c.end >= time) ?? published[published.length - 1];
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main).toContainText(expected.title);
    await expect(main).not.toContainText(draft.title);
  });
}

for (const [title, day, time] of [
  ["January Jugalbandi", "", ""],
  ["Strings at Dusk", "Friday", ""],
  ["Morning Ragas of Spring", "", "10:30 AM"],
  ["Sunday Matinee", "Sunday", "2:15 PM"],
] as const) {
  test(`homepage notices during ${title}`, async ({ page, setTime }) => {
    const concert = season.find(c => c.title.startsWith(title))!;
    await setTime(new Date(concert.start + 60000));
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main).toContainText(concert.title);
    const messages = [];
    if (day) messages.push(`Please note this is a ${day} concert.`);
    if (time) messages.push(`Please note time for this concert is ${time}.`);
    await expect(main.getByText(/^Please note/)).toHaveText(messages);
  });
}

async function checkCalendar(page: Page, selectedYear: number) {
  await page.goto("/concerts/calendar");
  const cards = page.getByRole("main").locator('a[href^="/concerts/"]');
  const expected = published.filter(c => c.year === selectedYear).map(c => "/concerts/" + c.id);
  await expect(cards).toHaveCount(expected.length);
  expect(await cards.evaluateAll(links => links.map(link => link.getAttribute("href")))).toEqual(expected);
}

test("calendar includes exactly the published season in order", async ({ page }) => {
  await checkCalendar(page, year);
});

test("calendar changes seasons at Los Angeles midnight", async ({ page, setTime }) => {
  const midnight = Date.parse(`${year - 2}-01-01T08:00:00Z`);
  await setTime(new Date(midnight - 1000));
  await checkCalendar(page, year - 3);
  await setTime(new Date(midnight));
  await checkCalendar(page, year - 2);
});
