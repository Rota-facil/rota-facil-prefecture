import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const port = process.env.E2E_WEB_PORT ?? "3001";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  forbidOnly: !!process.env.CI,
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    browserName: "chromium",
  },
  webServer: {
    command: "npm exec next -- dev --webpack",
    url: `${baseURL}/login`,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
    env: {
      PORT: port,
      NEXT_FONT_GOOGLE_MOCKED_RESPONSES: resolve("e2e/google-fonts.cjs"),
      NEXT_PUBLIC_WEB_BASE_URL:
        process.env.E2E_API_URL ?? "http://localhost:8080",
    },
  },
});
