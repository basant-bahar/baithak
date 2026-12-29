import { test } from "./fixtures";
import { submitMailingList } from "../support/forms";
import { winterRecital, offsetDate, memberships } from "./seed.cjs";
import { expect, type APIRequestContext } from "@playwright/test";

type Mail = { to: string; subject: string; message: string; bcc?: string[] };

async function messages(request: APIRequestContext, recipient: string): Promise<Mail[]> {
  const mail: Mail[] = await (await request.get("/test-mail")).json();
  return mail.filter(item => item.to === recipient);
}

test("mailing list confirmation links add and remove a subscriber", async ({ page, request }) => {
  const email = "mailing@example.test";
  for (const action of ["Subscribe", "Unsubscribe"]) {
    await submitMailingList(page, action, email);
    await expect(page.getByText(/receive a confirmation email/i)).toBeVisible();
    const mail = (await messages(request, email)).at(-1)!;
    const link = mail.message.match(/href="([^"]+)"/)![1].replaceAll("&amp;", "&");
    expect(link).toContain("/subscriptions?action=" + action.toLowerCase());
    await page.goto(link);
    await expect(page.getByRole("main")).toContainText(action.toLowerCase() + "d!");
    await page.goto("/admin/subscriptions");
    const list = page.getByRole("main").getByRole("list");
    await expect(list).toContainText("preview@example.test");
    if (action === "Subscribe") await expect(list).toContainText(email);
    else await expect(list).not.toContainText(email);
  }
});

test("invalid confirmation code produces an error and no success message", async ({ page }) => {
  await page.goto("/subscriptions?action=subscribe&email=invalid@example.test&code=bad");
  await expect(page.locator("main .main-container > div.text-center")).toHaveText(/invalid|malformed|JWT|token|error/i);
  await expect(page.getByRole("main")).not.toContainText("been subscribed");
});

test("notification preview and test group delivery exclude other subscribers", async ({ page, request }) => {
  await page.goto("/admin/notifications");
  const main = page.getByRole("main");
  const row = main.getByRole("listitem").filter({ hasText: "Season announcement" });
  await row.getByRole("link", { name: "View" }).click();
  await expect(page.frameLocator("main iframe").getByText("Spring", { exact: true })).toBeVisible();
  await main.getByRole("link", { name: "Email" }).click();
  await expect(main.getByRole("combobox")).toHaveValue("test");
  await main.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL("/admin/notifications");
  await expect.poll(async () => (await messages(request, "news@example.test")).length).toBe(1);
  const [mail] = await messages(request, "news@example.test");
  expect(mail.subject).toBe("Season announcement");
  expect(mail.bcc).toEqual(["preview@example.test"]);
  expect(mail.message).toContain("Doors open at six");
});

test("expiry date range controls the preview and reminder recipients", async ({ page, request }) => {
  await page.clock.setFixedTime(new Date("2026-12-31T18:00:00Z"));
  await page.goto("/admin/memberships");
  await page.locator('main a[href*="expiry-notifications"]').click();
  const main = page.getByRole("main");
  const dates = main.locator('input[type="date"]');
  await dates.first().fill("2028-02-29");
  await expect(dates.first()).toHaveValue("2028-02-29");
  await dates.first().fill(offsetDate(0));
  await expect(dates.first()).toHaveValue(offsetDate(0));
  await dates.last().fill(offsetDate(16));
  await expect(main).toContainText("Asha Roy");
  await dates.last().fill(memberships[0].expiry);
  await expect(main).not.toContainText("Asha Roy");
  await dates.last().fill(offsetDate(16));
  await expect(main).toContainText("Asha Roy");
  await main.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL("/admin/memberships");
  const [mail] = await messages(request, "asha@example.test");
  expect(mail.message).toContain("Asha Roy");
});

test("revised RSVPs replace the ticket count and appear on the desk printout", async ({ page, request }) => {
  const main = page.getByRole("main");
  for (const count of [2, 3]) {
    await page.goto(`/concerts/rsvp/${winterRecital.id}`);
    await page.getByPlaceholder("Your email").fill("guest@example.test");
    await page.getByPlaceholder("Rsvps").fill(String(count));
    await main.getByRole("button", { name: "Rsvp", exact: true }).click();
    await expect(main).toContainText("Thanks for your RSVP");
    await page.goto("/admin/rsvps");
    const row = main.getByRole("listitem").filter({ hasText: "Winter Recital" });
    await expect(row.getByText(String(count), { exact: true })).toBeVisible();
  }
  expect(await messages(request, "guest@example.test")).toHaveLength(2);
  const popup = page.waitForEvent("popup");
  await main.getByRole("listitem").filter({ hasText: "Winter Recital" })
    .getByRole("button", { name: "Print", exact: true }).click();
  const print = await popup;
  await expect(print.getByText("guest@example.test")).toBeVisible();
  await expect(print.getByText("3", { exact: true })).toBeVisible();
});
