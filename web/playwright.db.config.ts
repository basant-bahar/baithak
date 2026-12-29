import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

export default defineConfig({
  ...config,
  testDir: "./tests/database",
  webServer: {
    command: "node tests/ui/server.cjs --database",
    url: "http://127.0.0.1:3199/ready",
    timeout: 180_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
  },
});
