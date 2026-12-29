import { defineConfig } from "@playwright/test";

import "./tests/support/reference.cjs";

const baseURL = "http://127.0.0.1:3199";

export default defineConfig({
  testDir: "./tests/ui",
  workers: 1,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    timezoneId: "America/New_York",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node tests/ui/server.cjs",
    url: baseURL + "/ready",
    timeout: 180_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
  },
});
