import { writeFile } from "node:fs/promises";
import { test as base, expect } from "@playwright/test";
import type { UserEntity } from "@/types/entites/UserEntity";

const api = "https://api.example.test";
export const token = "token-e2e-rotas";
export const first = [
  "Linha Centro",
  "Linha Sul",
  "Linha Leste",
  "Linha Oeste",
  "Linha Parque",
];
export const second = ["Linha Serra", "Linha Lago"];

export const test = base.extend<{
  mockedApi: { listRequests: { path: string; authorization?: string }[] };
}>({
  mockedApi: [
    async ({ page }, use, testInfo) => {
      const content = [...first, ...second].map((name, index) => ({
        id: `rota-${index + 1}`,
        name,
        shift: "MORNING",
        going: "07:10:00",
        goingFinish: "08:00:00",
        return_: "12:30:00",
        returnFinish: "13:20:00",
        daysOfWeek: ["MONDAY"],
        institutions: [],
        boardPoints: [],
        vehicles: [{ id: "veiculo-1", plate: "ABC1D23" }],
      }));
      const responses = new Map<string, unknown>([
        [
          "/routes",
          { content, number: 0, size: 20, totalElements: 7, totalPages: 1 },
        ],
        [
          "/users/me",
          {
            id: "gestor-e2e",
            name: "Gestor E2E",
            email: "gestor@example.test",
            cpf: "00000000000",
            prefecture: { id: "prefeitura-e2e", name: "Prefeitura E2E" },
            role: "ADMIN",
          } satisfies UserEntity,
        ],
        ["/places/institutions?page=0&size=100", { content: [] }],
        ["/places/board-points?page=0&size=100", { content: [] }],
        ["/vehicles", []],
        ["/users/drivers", []],
        ["/notifications/my?page=0&size=4", { content: [] }],
      ]);
      const cors = {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET",
        "access-control-allow-headers": "authorization, content-type",
      };
      const listRequests: { path: string; authorization?: string }[] = [];
      const unexpected: string[] = [];
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await page.route(`${api}/**`, async (route) => {
        const request = route.request();
        const { pathname, search } = new URL(request.url());
        const path = pathname + search;
        if (request.method() === "OPTIONS") {
          await route.fulfill({ status: 204, headers: cors });
          return;
        }
        if (request.method() === "GET") {
          if (pathname === "/routes") {
            listRequests.push({
              path,
              authorization: request.headers().authorization,
            });
          }
          if (path === "/files/users/profile-pic") {
            await route.fulfill({ status: 404, headers: cors });
            return;
          }
          if (responses.has(path)) {
            await route.fulfill({ json: responses.get(path), headers: cors });
            return;
          }
        }
        unexpected.push(`${request.method()} ${path}`);
        await route.abort();
      });

      await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use({ listRequests });

      const scripts = await page.coverage.stopJSCoverage();
      expect(unexpected).toEqual([]);
      expect(pageErrors).toEqual([]);
      await writeFile(
        testInfo.outputPath("chromium-v8.json"),
        JSON.stringify(scripts),
      );
    },
    { auto: true },
  ],
});

test.use({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: "http://127.0.0.1:3101",
        localStorage: [{ name: "access_token", value: token }],
      },
    ],
  },
});
