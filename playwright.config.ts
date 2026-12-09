import { defineConfig } from "@playwright/test";

const port = process.env.E2E_WEB_PORT ?? "3001";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    browserName: "chromium",
  },
  webServer: {
    command: "npm exec next -- dev",
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    env: {
      PORT: port,
      NEXT_PUBLIC_WEB_BASE_URL:
        process.env.E2E_API_URL ?? "http://localhost:8080",
    },
  },
});
