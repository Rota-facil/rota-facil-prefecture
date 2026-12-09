import {
  errors,
  expect,
  type Page,
  type Request,
  type Response,
  test,
} from "@playwright/test";

async function loginAndReadProfile(page: Page, api: string) {
  const matchesLogin = (request: Request) => {
    const { origin, pathname } = new URL(request.url());
    return (
      request.method() === "POST" &&
      `${origin}${pathname}` === `${api}/auth/login`
    );
  };
  let dispatched = false;
  let httpStatus: number | undefined;
  let category = "abrir página de login";
  const onRequest = (request: Request) => {
    if (matchesLogin(request)) dispatched = true;
  };
  const onResponse = (response: Response) => {
    if (matchesLogin(response.request())) httpStatus = response.status();
  };

  page.on("request", onRequest);
  page.on("response", onResponse);
  const diagnostic = (result: string) =>
    `POST /auth/login | status: ${httpStatus ?? (dispatched ? "sem resposta" : "não disparado")} | categoria: ${result}`;

  let profileResponse: Promise<Response | undefined>;
  try {
    await page.goto("/login");
    const email = page.getByPlaceholder("Email", { exact: true });
    const password = page.getByPlaceholder("Senha", { exact: true });
    const submit = page.getByRole("button", { name: "Entrar", exact: true });

    category = "localizar formulário";
    await Promise.all([
      email.waitFor({ state: "visible", timeout: 8_000 }),
      password.waitFor({ state: "visible", timeout: 8_000 }),
      submit.waitFor({ state: "visible", timeout: 8_000 }),
    ]);

    category = "preencher formulário";
    await email.fill(process.env.E2E_LOGIN_EMAIL ?? "");
    await password.fill(process.env.E2E_LOGIN_PASSWORD ?? "");

    // Subscribe before clicking so a fast response cannot escape either waiter.
    profileResponse = page
      .waitForResponse(
        (response) =>
          response.url() === `${api}/users/me` &&
          response.request().method() === "GET",
        { timeout: 25_000 },
      )
      .catch(() => undefined);
    const loginResult = Promise.race([
      page
        .waitForResponse((response) => matchesLogin(response.request()), {
          timeout: 15_000,
        })
        .then((response) =>
          response.ok() ? "sucesso" : "resposta HTTP sem sucesso",
        ),
      page
        .waitForEvent("requestfailed", {
          predicate: matchesLogin,
          timeout: 0,
        })
        .then(() => "falha de rede ao aguardar resposta"),
    ]).catch((error: unknown) =>
      error instanceof errors.TimeoutError
        ? "tempo esgotado ao aguardar resposta"
        : "falha ao aguardar resposta",
    );

    category = "enviar formulário";
    await submit.click();
    category = await loginResult;
  } catch (error) {
    const reason =
      error instanceof errors.TimeoutError ? "tempo esgotado" : "falha";
    throw new Error(diagnostic(`${reason} ao ${category}`));
  } finally {
    page.off("request", onRequest);
    page.off("response", onResponse);
  }

  if (category !== "sucesso") throw new Error(diagnostic(category));
  console.info(diagnostic(category));
  return profileResponse;
}

test("entra pelo login e consulta as rotas da prefeitura de teste", async ({
  page,
}, testInfo) => {
  const api = (process.env.E2E_API_URL ?? "").trim().replace(/\/+$/, "");
  const endpoint = (response: Response, path: string, method: string) =>
    response.url() === `${api}${path}` &&
    response.request().method() === method;
  const profile = await loginAndReadProfile(page, api);
  let phase = "validar o perfil ADMIN e a prefeitura de teste";
  try {
    expect(profile?.ok()).toBe(true);
    const user = await profile?.json();
    expect(
      user.role === "ADMIN" &&
        user.prefecture?.id === process.env.E2E_PREFECTURE_ID,
    ).toBe(true);
    await expect(page).toHaveURL(/\/home$/);

    phase = "abrir Rotas e receber a listagem real";
    let listings = 0;
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (
        request.method() === "GET" &&
        `${url.origin}${url.pathname}` === `${api}/routes`
      ) {
        listings++;
      }
    });
    const [response] = await Promise.all([
      page.waitForResponse((result) => endpoint(result, "/routes", "GET"), {
        timeout: 15_000,
      }),
      page.getByRole("button", { name: "Rotas", exact: true }).click(),
    ]);
    expect(response.ok()).toBe(true);
    await expect(page).toHaveURL(/\/routes$/);
    phase = "verificar os dados controlados da listagem";
    const { content } = await response.json();
    expect(Array.isArray(content) && content.length > 0).toBe(true);
    const names = (content as { name: string }[]).map(({ name }) => name);
    expect(
      names.every(
        (name) => typeof name === "string" && name.trim().length > 0,
      ) && new Set(names).size === names.length,
    ).toBe(true);

    const table = page.getByRole("table");
    const rows = table.getByRole("row").filter({ has: page.getByRole("cell") });
    const next = page.getByRole("button", {
      name: "Próxima página",
      exact: true,
    });
    const previous = page.getByRole("button", {
      name: "Página anterior",
      exact: true,
    });

    async function expectPage(offset: number) {
      const visible = names.slice(offset, offset + 5);
      await expect(rows).toHaveCount(visible.length);
      for (const [index, name] of visible.entries()) {
        await expect(
          rows
            .nth(index)
            .getByRole("cell")
            .first()
            .getByText(name, { exact: true }),
        ).toBeVisible();
      }
      expect(listings).toBe(1);
    }

    phase = "verificar a primeira página na ordem retornada pela API";
    await expectPage(0);
    await expect(previous).toBeDisabled();
    if (names.length <= 5) {
      await expect(next).toBeDisabled();
      const description =
        "Paginação real pendente. A API retornou apenas uma página local.";
      testInfo.annotations.push({ type: "pendência", description });
      console.info(description);
      return;
    }

    phase = "verificar a ida e a volta sem outra listagem HTTP";
    await next.click();
    await expectPage(5);
    await previous.click();
    await expectPage(0);
    await expect(previous).toBeDisabled();
    console.info("Paginação real validada em duas páginas locais.");
  } catch {
    // Keep network and locator diagnostics out of reports for the real account.
    throw new Error(`E2E com API real falhou ao ${phase}.`);
  }
});
