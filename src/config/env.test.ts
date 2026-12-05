import { afterEach, beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_WEB_BASE_URL", undefined);
  vi.stubEnv("NEXT_PUBLIC_GRAFANA_URL", undefined);
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_LOGIN_PREFECTURE_URL", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("normaliza URLs públicas e disponibiliza o endereço do login Google", async () => {
  vi.stubEnv("NEXT_PUBLIC_WEB_BASE_URL", "https://api.example.test/v1///");
  vi.stubEnv("NEXT_PUBLIC_GRAFANA_URL", "https://monitor.example.test///");
  vi.stubEnv(
    "NEXT_PUBLIC_GOOGLE_LOGIN_PREFECTURE_URL",
    "https://login.example.test",
  );
  const { env, getGrafanaUrl } = await import("./env");

  expect(env.WEB_BASE_URL).toBe("https://api.example.test/v1");
  expect(env.GOOGLE_LOGIN_PREFECTURE_URL).toBe("https://login.example.test");
  expect(getGrafanaUrl()).toBe("https://monitor.example.test");
});

test.each([
  undefined,
  "",
  "inválido",
  "http://backend:8087",
  "http://abcdef123456",
])("usa gateway local no servidor quando a URL é %j", async (url) => {
  vi.stubEnv("NEXT_PUBLIC_WEB_BASE_URL", url);
  const { env } = await import("./env");

  expect(env.WEB_BASE_URL).toBe("http://localhost:8080");
});

test("usa o protocolo e o hostname do navegador para os endereços padrão", async () => {
  vi.stubGlobal("window", {
    location: { protocol: "https:", hostname: "prefeitura.example.test" },
  });
  vi.stubEnv("NEXT_PUBLIC_WEB_BASE_URL", "http://backend:8087");
  const { env, getGrafanaUrl } = await import("./env");

  expect(env.WEB_BASE_URL).toBe("https://prefeitura.example.test:8080");
  expect(getGrafanaUrl()).toBe("https://prefeitura.example.test:3000");
});

test("usa o endereço local do Grafana no servidor", async () => {
  const { getGrafanaUrl } = await import("./env");

  expect(getGrafanaUrl()).toBe("http://localhost:3000");
});
