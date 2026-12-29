import { test as base } from "@playwright/test";
import { now } from "./reference.cjs";

export const test = base.extend({
  page: async ({ page }, run) => {
    await page.clock.setFixedTime(now);
    await run(page);
  },
});
