import { expect } from "@playwright/test";
import { signIn, test } from "./support/prefecture";

test("administrador entra no painel da prefeitura e mantém a sessão", async ({
  createPrefecture,
  page,
}) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  const name = process.env.E2E_PREFECTURE_NAME;

  if ((email || password || name) && !(email && password && name)) {
    throw new Error(
      "Defina E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD e E2E_PREFECTURE_NAME juntos.",
    );
  }

  const prefecture =
    email && password && name
      ? { admin: { email, password }, name }
      : await createPrefecture();
  const greeting = await signIn(page, prefecture.admin, prefecture.name);
  await page.reload();
  await expect(greeting).toBeVisible();
});
