import { expect } from "@playwright/test";
import { createRouteResources, signIn, test } from "./support/prefecture";

test("prefeitura cadastra uma rota recorrente e vê a viagem gerada para hoje", async ({
  createPrefecture,
  page,
}) => {
  const prefecture = await createPrefecture();
  const resources = await createRouteResources(prefecture);
  const name = "Rota recorrente E2E";
  const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];

  await signIn(page, prefecture.admin, prefecture.name);
  await page.goto("/routes");
  await page.getByRole("button", { name: "Nova rota" }).click();
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Criar rota" }) });
  await form.getByPlaceholder("Centro -> E.M. João Paulo").fill(name);

  for (const day of days) {
    await form.getByRole("checkbox", { name: day, exact: true }).check();
  }

  for (const [button, label, id] of [
    [
      "Adicionar instituição",
      resources.institutionName,
      resources.institution.id,
    ],
    ["Adicionar ponto", resources.boardPointName, resources.boardPoint.id],
    ["Adicionar veículo", resources.plate, resources.vehicle.id],
  ] as const) {
    const select = form.getByRole("combobox").filter({
      has: page.locator("option", { hasText: label }),
    });
    if ((await select.count()) === 0) {
      await form.getByRole("button", { name: button, exact: true }).click();
    }
    await select.selectOption(id);
  }
  await form.getByRole("button", { name: "Criar rota" }).click();

  const routeRow = page.getByRole("row").filter({ hasText: name });
  await expect(routeRow).toBeVisible();
  await page.reload();
  const daysCell = routeRow.getByRole("cell").filter({
    hasText: /^(Seg|Ter|Qua|Qui|Sex|Sab|Dom),/,
  });
  await expect(daysCell).toHaveCount(1);
  expect((await daysCell.innerText()).split(", ").sort()).toEqual(
    [...days].sort(),
  );

  await page.goto("/trips");
  const tripRow = page.getByRole("row").filter({ hasText: name });
  await expect(tripRow).toHaveCount(1);
  await expect(tripRow).toContainText(resources.plate);
  await expect(tripRow).toContainText("Aguardando");
});
