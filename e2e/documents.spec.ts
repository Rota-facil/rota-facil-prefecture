import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type APIRequestContext, expect } from "@playwright/test";
import { signIn, test } from "./support/prefecture";

async function uploadDocument(
  api: APIRequestContext,
  path: string,
  name: string,
) {
  const response = await api.post(path, {
    multipart: {
      file: {
        name,
        mimeType: "application/pdf",
        buffer: await readFile(join(__dirname, "fixtures", "documento.pdf")),
      },
    },
  });
  expect(response.status(), `Envio do documento de teste ${name}`).toBe(200);
}

test("prefeitura aprova comprovante de matrícula e mantém a avaliação", async ({
  authenticate,
  createPrefecture,
  page,
}) => {
  const prefecture = await createPrefecture();
  const studentName = "Aluno do comprovante E2E";
  const { email, password } = await prefecture.createUser(
    "STUDENT",
    studentName,
  );
  const studentApi = await authenticate({ email, password });
  await uploadDocument(
    studentApi,
    "/documents/enrollment-certificate",
    "matricula-e2e.pdf",
  );

  await signIn(page, prefecture.admin, prefecture.name);
  await page.goto("/students");

  const row = page.getByRole("row").filter({ hasText: studentName });
  await expect(row.getByText("Em análise", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Ver comprovante" }).click();
  const document = page.getByRole("dialog", {
    name: "Comprovante de matrícula",
  });
  await expect(
    document.getByRole("button", { name: "matricula-e2e.pdf" }),
  ).toBeVisible();
  await document.getByRole("button", { name: "Aceitar" }).click();
  await expect(
    document.getByText("Docs: Em dia", { exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(row.getByText("Aprovado", { exact: true })).toBeVisible();
});

test("prefeitura rejeita CNH e mantém a avaliação ao reabrir o perfil", async ({
  createPrefecture,
  page,
}) => {
  const prefecture = await createPrefecture();
  const driverName = "Motorista da CNH E2E";
  const driver = await prefecture.createUser("DRIVER", driverName);
  await uploadDocument(
    prefecture.api,
    `/documents/cnh/drivers/${driver.id}`,
    "cnh-e2e.pdf",
  );

  await signIn(page, prefecture.admin, prefecture.name);
  await page.goto("/drivers");
  await expect(page.getByText(driverName, { exact: true })).toBeVisible();
  const profile = page.getByRole("button", { name: "Ver perfil" });
  await profile.click();
  const document = page
    .getByRole("dialog")
    .filter({ hasText: "CNH do motorista" });
  await expect(
    document.getByRole("button", { name: "cnh-e2e.pdf" }),
  ).toBeVisible();
  await document.getByRole("button", { name: "Rejeitar" }).click();
  await expect(
    document.getByText("Docs: Rejeitada", { exact: true }),
  ).toBeVisible();

  await page.reload();
  await profile.click();
  await expect(
    document.getByText("Docs: Rejeitada", { exact: true }),
  ).toBeVisible();
});
