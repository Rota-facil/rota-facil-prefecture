import { randomUUID } from "node:crypto";
import {
  type APIRequestContext,
  test as base,
  expect,
  type Page,
} from "@playwright/test";
import { hash } from "bcryptjs";
import { Client } from "pg";

type Account = { email: string; password: string };
type Role = "ADMIN" | "DRIVER" | "STUDENT";

export async function signIn(page: Page, account: Account, name: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(account.email);
  await page.getByPlaceholder("Senha").fill(account.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/home");
  const greeting = page
    .getByRole("heading", { level: 1 })
    .filter({ hasText: `, ${name}!` });
  await expect(greeting).toBeVisible();
  return greeting;
}

type Prefecture = {
  id: string;
  name: string;
  admin: Account;
  api: APIRequestContext;
  createUser: (
    role: "DRIVER" | "STUDENT",
    name: string,
  ) => Promise<Account & { id: string }>;
};

export const test = base.extend<{
  database: () => Promise<Client>;
  authenticate: (account: Account) => Promise<APIRequestContext>;
  createPrefecture: () => Promise<Prefecture>;
}>({
  // biome-ignore lint/correctness/noEmptyPattern: O Playwright exige desestruturar as dependências da fixture.
  database: async ({}, use) => {
    let client: Client | undefined;
    try {
      await use(async () => {
        if (!client) {
          const connectionString = process.env.E2E_DATABASE_URL;
          if (!connectionString) {
            throw new Error(
              "Defina E2E_DATABASE_URL com a URL do banco de teste do monólito.",
            );
          }
          client = new Client({ connectionString });
          await client.connect();
        }
        return client;
      });
    } finally {
      await client?.end();
    }
  },

  authenticate: async ({ playwright }, use) => {
    const contexts: APIRequestContext[] = [];
    const baseURL = process.env.E2E_API_URL ?? "http://localhost:8080";
    const publicApi = await playwright.request.newContext({ baseURL });
    contexts.push(publicApi);
    try {
      await use(async (account) => {
        const response = await publicApi.post("/auth/login", { data: account });
        expect(response.status(), "Login da conta de teste no monólito").toBe(
          200,
        );
        const { accessToken } = (await response.json()) as {
          accessToken: string;
        };
        const api = await playwright.request.newContext({
          baseURL,
          extraHTTPHeaders: { Authorization: `Bearer ${accessToken}` },
        });
        contexts.push(api);
        return api;
      });
    } finally {
      await Promise.all(contexts.map((context) => context.dispose()));
    }
  },

  createPrefecture: async ({ authenticate, database }, use) => {
    await use(async () => {
      const db = await database();
      const id = randomUUID();
      const name = `Prefeitura E2E ${id.slice(0, 8)}`;

      async function createUser(role: Role, userName: string) {
        const userId = randomUUID();
        const email = `${userId}@example.test`;
        const password = randomUUID();
        await db.query(
          `INSERT INTO users_tb (user_id, prefecture_id, name, email, password, role)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [userId, id, userName, email, await hash(password, 10), role],
        );
        return { id: userId, email, password };
      }

      await db.query(
        `INSERT INTO prefectures_tb (prefecture_id, name, region, uf)
         VALUES ($1, $2, 'NORTH_EAST', 'CE')`,
        [id, name],
      );
      const admin = await createUser("ADMIN", `Admin ${name}`);
      const api = await authenticate({
        email: admin.email,
        password: admin.password,
      });
      return { id, name, admin, api, createUser };
    });
  },
});

export async function createRouteResources(prefecture: Prefecture) {
  const driver = await prefecture.createUser("DRIVER", "Motorista E2E");
  const plate = `E2E${prefecture.id.slice(0, 5).toUpperCase()}`;
  const institutionName = "Escola E2E";
  const boardPointName = "Parada E2E";

  const [vehicle, institution, boardPoint] = await Promise.all([
    post<{ id: string }>(prefecture.api, "/vehicles", {
      driverId: driver.id,
      capacity: 30,
      plate,
      vehicleType: "BUS",
    }),
    post<{ id: string }>(prefecture.api, "/places/institutions", {
      name: institutionName,
      latitude: -3.73,
      longitude: -38.52,
    }),
    post<{ id: string }>(prefecture.api, "/places/board-points", {
      name: boardPointName,
      latitude: -3.74,
      longitude: -38.53,
    }),
  ]);

  return {
    vehicle,
    institution,
    boardPoint,
    plate,
    institutionName,
    boardPointName,
  };
}

export async function createRoute(
  api: APIRequestContext,
  resources: Awaited<ReturnType<typeof createRouteResources>>,
  name: string,
) {
  return post<{ id: string }>(api, "/routes", {
    name,
    shift: "MORNING",
    daysOfWeek: [],
    going: "06:30",
    goingFinish: "07:30",
    return_: "12:00",
    returnFinish: "13:00",
    vehicles: [resources.vehicle.id],
    institutions: [
      {
        institutionId: resources.institution.id,
        institutionGoing: "07:00",
        institutionFinish: "12:00",
      },
    ],
    boardPoints: [
      {
        boardPointId: resources.boardPoint.id,
        boardTimeGoing: "06:40",
        boardTimeFinish: "12:20",
      },
    ],
  });
}

export async function post<T>(
  api: APIRequestContext,
  path: string,
  data: object,
): Promise<T> {
  const response = await api.post(path, { data });
  expect(response.status(), `Preparação do cenário via POST ${path}`).toBe(201);
  return response.json();
}
