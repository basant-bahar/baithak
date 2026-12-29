import { test as base } from "../support/test";
import { expect } from "@playwright/test";

// The homepage and calendar query concerts during server rendering.
export const test = base.extend<{
  database: void;
  setTime: (date: Date) => Promise<void>;
}>({
  // Reset before each test so retries also start from the seed after a failure.
  database: [async ({ request }, run) => {
    await expect(await request.post("/test-reset")).toBeOK();
    await run();
  }, { auto: true }],
  setTime: async ({ page, request }, run) => {
    await run(async date => {
      const headers = { "x-test-time": String(date.getTime()) };
      await expect(await request.post("/test-clock", { headers })).toBeOK();
      await page.clock.setFixedTime(date);
    });
    await expect(await request.post("/test-clock")).toBeOK();
  },
});
