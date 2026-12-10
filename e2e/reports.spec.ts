import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { expect } from "@playwright/test";
import {
  createRoute,
  createRouteResources,
  signIn,
  test,
} from "./support/prefecture";

const run = promisify(execFile);

function normalizePdfText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

test("prefeitura baixa os dois relatórios com os dados do período selecionado", async ({
  createPrefecture,
  database,
  page,
}) => {
  const prefecture = await createPrefecture();
  const resources = await createRouteResources(prefecture);
  const route = await createRoute(
    prefecture.api,
    resources,
    "Rota do relatório E2E",
  );
  const student = await prefecture.createUser(
    "STUDENT",
    "Aluno do relatório E2E",
  );
  const db = await database();

  const start = "2025-05-06";
  const end = "2025-05-07";
  const included = "Registro dentro do período E2E";
  const excluded = "Registro fora do período E2E";
  const reason = "Manutenção de teste";

  for (const [name, date] of [
    [included, end],
    [excluded, "2025-05-08"],
  ]) {
    const id = randomUUID();
    await db.query(
      `WITH trip AS (
         INSERT INTO trips_tb (trip_id, name, vehicle_id, route_id, prefecture_id, actual_status, reason_of_cancellation, created_at)
         VALUES ($1, $2, $3, $4, $5, 'CANCELLED', $6, $7)
         RETURNING trip_id
       ), status AS (
         INSERT INTO trip_status_tb (trip_status_id, trip_id, progress, description, created_at)
         SELECT gen_random_uuid(), trip_id, 'CANCELLED', 'Viagem cancelada', $7::date + TIME '12:00' FROM trip
       )
       INSERT INTO trip_users_tb (trip_user_id, user_id, trip_id, institution_id, board_point_id, presence)
       SELECT gen_random_uuid(), $8, trip_id, $9, $10, 'ABSENT' FROM trip`,
      [
        id,
        name,
        resources.vehicle.id,
        route.id,
        prefecture.id,
        reason,
        date,
        student.id,
        resources.institution.id,
        resources.boardPoint.id,
      ],
    );
  }

  await signIn(page, prefecture.admin, prefecture.name);
  await page.goto("/report");
  await page.getByLabel("Data inicial").fill(start);
  await page.getByLabel("Data final").fill(end);

  for (const [title, details] of [
    ["Presença diária", ["Aluno do relatório E2E", "Ausente"]],
    ["Viagens canceladas", [reason]],
  ] as const) {
    const card = page.getByRole("article", { name: title });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      card.getByRole("button", { name: "Baixar PDF" }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    const { stdout } = await run("pdftotext", [await download.path(), "-"]);
    const content = normalizePdfText(stdout);
    expect(content).toContain(normalizePdfText(included));
    expect(content).not.toContain(normalizePdfText(excluded));
    for (const detail of details) {
      expect(content).toContain(normalizePdfText(detail));
    }
  }
});
