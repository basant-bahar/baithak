import { test } from "./fixtures";
import { expect, type Page } from "@playwright/test";

const records = [
  {
    path: "artists", label: "Artist", field: "Name", original: "Mira Sen", updated: "Mira Das",
    fields: { Bio: "Concert musician" },
    async configure(page: Page) {
      const instrument = page.getByPlaceholder("Press enter to add instrument");
      await instrument.fill("Flute");
      await instrument.press("Enter");
      await expect(page.getByText("Flute", { exact: true })).toBeVisible();
    },
  },
  {
    path: "venues", label: "Venue", field: "Name", original: "Rose Hall", updated: "Rose Theatre",
    fields: { Street: "15 Oak Avenue", City: "Berkeley", State: "CA", Zip: "94704" },
  },
  {
    path: "authUsers", label: "User", field: "First name", original: "Leena", updated: "Lina",
    fields: { "Last name": "Kumar", "Email address": "lina@example.test" },
  },
  {
    path: "subscriptions", label: "Subscription", field: "Email address",
    original: "subscriber@example.test", updated: "listener@example.test",
    fields: {},
    async configure(page: Page) {
      await page.getByRole("main").getByRole("combobox").selectOption("test");
    },
  },
  {
    path: "notifications", label: "Notification", field: "Subject",
    original: "Spring recital", updated: "Autumn recital",
    fields: { Message: "Doors open at six", "Post message": "Thank you" },
  },
];

for (const record of records) {
  test(`${record.label}: create, search, edit and delete`, async ({ page }) => {
    const path = "/admin/" + record.path;
    const main = page.getByRole("main");
    const search = main.getByRole("searchbox");
    const rows = main.getByRole("listitem");
    const field = page.getByPlaceholder(record.field, { exact: true });
    const save = main.getByRole("button", { name: "Save", exact: true });
    await page.goto(path);
    await main.getByRole("link", { name: "Add " + record.label }).click();
    await field.fill(record.original);
    for (const [placeholder, value] of Object.entries(record.fields)) {
      await page.getByPlaceholder(placeholder, { exact: true }).fill(value);
    }
    await record.configure?.(page);
    await save.click();
    await expect(page).toHaveURL(path);
    await page.reload();
    await expect(rows.filter({ hasText: record.original })).toBeVisible();
    await search.fill("no-match-999");
    await expect(main.getByRole("list")).toBeAttached();
    await expect(rows).toHaveCount(0);
    await search.fill(record.original);
    await expect(rows).toHaveCount(1);
    await rows.getByRole("link", { name: "Edit" }).click();
    await expect(field).toHaveValue(record.original);
    for (const [placeholder, value] of Object.entries(record.fields)) {
      await expect(page.getByPlaceholder(placeholder, { exact: true })).toHaveValue(value);
    }
    await field.fill(record.updated);
    await save.click();
    await expect(page).toHaveURL(path);
    await page.reload();
    const updated = rows.filter({ hasText: record.updated });
    await expect(updated).toBeVisible();
    await expect(rows.filter({ hasText: record.original })).toHaveCount(0);
    await updated.getByRole("button", { name: "Delete" }).click();
    await expect(updated).toHaveCount(0);
    await page.reload();
    await expect(main.getByRole("list")).toBeAttached();
    await expect(updated).toHaveCount(0);
  });
}

test("advisory: preview, publish, revise and remove", async ({ page }) => {
  await page.goto("/admin/advisory");
  const main = page.getByRole("main");
  const message = page.getByPlaceholder("Advisory message");
  const footer = page.getByPlaceholder("Footer text");
  const save = main.getByRole("button", { name: "Save" });
  const remove = main.getByRole("button", { name: "Delete" });
  await expect(save).toBeDisabled();
  await expect(remove).toBeDisabled();
  await main.getByRole("combobox").selectOption("Info");
  await message.fill("**Venue change**");
  await footer.fill("Please check the calendar");
  await expect(main.locator("strong")).toHaveText("Venue change");
  await save.click();
  await expect(remove).toBeEnabled();
  await page.reload();
  await expect(message).toHaveValue("**Venue change**");
  await expect(footer).toHaveValue("Please check the calendar");
  await expect(main.getByRole("combobox")).toHaveValue("Info");
  await message.fill("Doors open at six");
  const update = page.waitForResponse(r => r.request().postData()?.includes("updateAdvisory") ?? false);
  await save.click();
  await update;
  await page.reload();
  await expect(message).toHaveValue("Doors open at six");
  await remove.click();
  await expect(message).toHaveValue("");
  await page.reload();
  await expect(remove).toBeDisabled();
  await expect(message).toHaveValue("");
});
