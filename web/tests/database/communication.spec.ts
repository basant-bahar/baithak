import { test } from "./fixtures";
import { setSession } from "../support/session";
import { submitMailingList } from "../support/forms";
import { winterRecital, offsetDate, memberships } from "./seed.cjs";
import { expect, type APIRequestContext } from "@playwright/test";

type Mail = { to: string; subject: string; message: string; bcc?: string[] };

async function messages(request: APIRequestContext, recipient: string): Promise<Mail[]> {
  const mail: Mail[] = await (await request.get("/test-mail")).json();
  return mail.filter(item => item.to === recipient);
}

for (const action of ["Subscribe", "Unsubscribe"]) {
  test(`${action} shows the same response for subscribed and unknown addresses`, async ({ page, request }) => {
    await setSession(page, "signedOut");
    for (const email of ["preview@example.test", "unknown@example.test"]) {
      await submitMailingList(page, action, email);
      const message = action === "Subscribe"
        ? "If this is a new subscription, you should receive a confirmation email. Please follow the instructions in it."
        : "You should receive a confirmation email for your unsubscribe request. Please follow the instructions in it.";
      await expect(page.getByText(message, { exact: true })).toBeVisible();
    }
    expect(await messages(request, "preview@example.test")).toHaveLength(action === "Unsubscribe" ? 1 : 0);
    expect(await messages(request, "unknown@example.test")).toHaveLength(action === "Subscribe" ? 1 : 0);
  });
}

test("signed-out recipient subscribes and unsubscribes through email links", async ({ page, browser, request, baseURL }) => {
  const email = "mailing+reader@example.test";
  await setSession(page, "signedOut");
  const admin = await browser.newPage();
  try {
    for (const action of ["Subscribe", "Unsubscribe"]) {
      await submitMailingList(page, action, email);
      await expect(page.getByPlaceholder("Enter email address")).toBeHidden();
      const mail = (await messages(request, email)).find(m => m.subject === action + " confirmation");
      expect(mail).toBeDefined();

      // Open the rendered email in a fresh tab, as a signed-out recipient would.
      const inbox = await page.context().newPage();
      await inbox.setContent(mail!.message);
      const link = inbox.getByRole("link", { name: "here" });
      const url = new URL((await link.getAttribute("href"))!);
      expect(url.origin + url.pathname).toBe(baseURL + "/subscriptions");
      expect(url.searchParams.get("action")).toBe(action.toLowerCase());
      expect(url.searchParams.get("email")).toBe(email);
      await link.click();
      await expect(inbox.getByRole("main")).toContainText("You have been " + action.toLowerCase() + "d!");
      await inbox.close();

      await admin.goto("/admin/subscriptions");
      const list = admin.getByRole("main").getByRole("list");
      await expect(list).toContainText("preview@example.test");
      if (action === "Subscribe") await expect(list).toContainText(email);
      else await expect(list).not.toContainText(email);
    }
  } finally {
    await admin.close();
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
