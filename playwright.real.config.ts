import { defineConfig } from "@playwright/test";
import mock from "./playwright.mock.config";

const required = [
  "E2E_API_URL",
  "E2E_LOGIN_EMAIL",
  "E2E_LOGIN_PASSWORD",
  "E2E_PREFECTURE_ID",
] as const;
const missing = required.filter((key) => !process.env[key]?.trim());
if (missing.length) {
  throw new Error(
    `API real indisponível para o teste. Defina ${missing.join(", ")}.`,
  );
}

const api = URL.parse(process.env.E2E_API_URL?.trim() ?? "");
if (
  !api ||
  !["http:", "https:"].includes(api.protocol) ||
  api.username ||
  api.password ||
  api.search ||
  api.hash ||
  api.port === "8087" ||
  /^[a-f0-9]{12}$/i.test(api.hostname)
) {
  throw new Error(
    "E2E_API_URL deve ser a URL pública HTTP(S) do backend de teste, sem credenciais ou parâmetros.",
  );
}

process.env.E2E_API_URL = api.href.replace(/\/+$/, "");

// Failure snapshots can include values typed into the login form.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";

export default defineConfig({
  ...mock,
  forbidOnly: true,
  testMatch: "**/*.real.ts",
  outputDir: "coverage/e2e-real/playwright",
  reporter: "dot",
  timeout: 120_000,
  expect: { timeout: 8_000 },
  use: {
    ...mock.use,
    actionTimeout: 8_000,
    navigationTimeout: 15_000,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  webServer: {
    ...mock.webServer,
    command: "node e2e/next-server.mjs --real",
  },
});
