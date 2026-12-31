import { submitMailingList } from "../support/forms";
import { test } from "../support/test";
import { expect } from "@playwright/test";
import { id } from "./ids.json";

for (const action of ["Subscribe", "Unsubscribe"]) {
  test(`mailing list: ${action}`, async ({ page }) => {
    await submitMailingList(page, action, "listener@example.test");
    await expect(page.getByText(action === "Subscribe" ? "If this is a new subscription" : "for your unsubscribe request")).toBeVisible();
  });
}

test("notification preview renders the formatted message", async ({ page }) => {
  await page.goto(`/admin/notifications/view/${id}`);
  await expect(page.frameLocator("main iframe").getByText("Join us")).toBeVisible();
});
