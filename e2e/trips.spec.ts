import { expect } from "@playwright/test";
import {
  createRoute,
  createRouteResources,
  signIn,
  test,
} from "./support/prefecture";

test("prefeitura cria uma viagem do dia para o veículo associado", async ({
  createPrefecture,
  page,
}) => {
  const prefecture = await createPrefecture();
  const resources = await createRouteResources(prefecture);
  const routeName = "Rota para viagem manual";
  const tripName = "Viagem manual E2E";
  const route = await createRoute(prefecture.api, resources, routeName);

  await signIn(page, prefecture.admin, prefecture.name);
  await page.goto("/trips");
  await page.getByRole("button", { name: "Nova viagem" }).click();
  await page.getByLabel("Nome da viagem").fill(tripName);
  await page
    .getByRole("combobox", { name: "Rota", exact: true })
    .selectOption({ label: routeName });
  await page
    .getByRole("combobox", { name: "Veículo associado" })
    .selectOption(resources.vehicle.id);
  await expect(
    page.getByRole("combobox", { name: "Rota", exact: true }),
  ).toHaveValue(route.id);
  await page.getByRole("button", { name: "Criar viagem", exact: true }).click();

  const row = page.getByRole("row").filter({ hasText: tripName });
  await expect(row).toBeVisible();
  await page.reload();
  await expect(row).toContainText(routeName);
  await expect(row).toContainText(resources.plate);
  await expect(row).toContainText("Aguardando");
});
