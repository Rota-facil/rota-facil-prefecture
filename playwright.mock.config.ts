import { defineConfig } from "@playwright/test";

export default defineConfig({
  forbidOnly: !!process.env.CI,
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  outputDir: "coverage/e2e/playwright",
  use: {
    browserName: "chromium",
    channel: "chromium",
    baseURL: "http://127.0.0.1:3101",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node e2e/next-server.mjs",
    stdout: "pipe",
    stderr: "pipe",
    port: 3101,
    timeout: 240_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 15_000 },
  },
});
