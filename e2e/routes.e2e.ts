import { expect } from "@playwright/test";
import { first, second, test, token } from "./mock-admin";

test("pagina sete rotas no navegador com uma única listagem HTTP", async ({
  page,
  mockedApi: { listRequests },
}) => {
  await page.goto("/routes");

  const table = page.getByRole("table");
  const next = page.getByRole("button", { name: "Próxima página" });
  const previous = page.getByRole("button", { name: "Página anterior" });

  async function expectPage(
    visible: string[],
    absent: string[],
    range: string,
  ) {
    for (const name of visible) {
      await expect(table.getByText(name, { exact: true })).toBeVisible();
    }
    for (const name of absent) {
      await expect(table.getByText(name, { exact: true })).toHaveCount(0);
    }
    await expect(
      page.getByText(`Mostrando ${range} de 7 registro(s)`),
    ).toBeVisible();
    expect(listRequests).toEqual([
      { path: "/routes", authorization: `Bearer ${token}` },
    ]);
  }

  await expectPage(first, second, "1-5");
  await expect(previous).toBeDisabled();
  await next.click();
  await expectPage(second, first, "6-7");
  await expect(next).toBeDisabled();
  await previous.click();
  await expectPage(first, second, "1-5");
  await expect(previous).toBeDisabled();
});
