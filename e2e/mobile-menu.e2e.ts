import { expect } from "@playwright/test";
import { test } from "./mock-admin";

test.use({ viewport: { width: 390, height: 844 } });

test("abre o menu móvel do ADMIN, fecha com Escape e navega para Rotas", async ({
  page,
}) => {
  await page.goto("/vehicles");

  const trigger = page.getByRole("button", { name: "Toggle Sidebar" });
  const menu = page.getByRole("dialog", { name: "Sidebar" });
  await expect(
    page.getByRole("button", { name: "Novo veículo" }),
  ).toBeVisible();
  await expect(trigger).toBeVisible();
  await expect(menu).toBeHidden();

  await trigger.click();
  await expect(menu).toBeVisible();
  for (const name of [
    "Dashboard",
    "Rotas",
    "Viagens",
    "Motoristas",
    "Veículos",
    "Instituições",
    "Ponto de embarque",
    "Alunos",
    "Análise preditiva",
    "Mapa de calor",
    "Relatórios",
    "Auditoria",
  ]) {
    await expect(menu.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(
    menu.getByRole("link", { name: "Abrir meu perfil" }),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: "Rotas", exact: true }).click();
  await expect(page).toHaveURL("/routes");

  // The authenticated layout keeps the controlled dialog open across navigation.
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(
    page.getByRole("table").getByRole("cell", { name: "Linha Centro" }),
  ).toBeVisible();
});
