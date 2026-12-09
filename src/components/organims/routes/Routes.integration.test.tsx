// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  integrationHttp,
  routeResponse,
} from "@/test/integration-http.test-support";
import Routes from "./Routes";

vi.mock("@/config/env", () => ({
  env: { WEB_BASE_URL: "https://api.example.test" },
}));

const http = integrationHttp();
const firstPage = [
  "Linha Centro",
  "Linha Sul",
  "Linha Leste",
  "Linha Oeste",
  "Linha Parque",
];
const secondPage = ["Linha Serra", "Linha Lago"];

beforeEach(() => {
  http.respond("GET", "/places/institutions?page=0&size=100", () =>
    Response.json({ content: [] }),
  );
  http.respond("GET", "/places/board-points?page=0&size=100", () =>
    Response.json({ content: [] }),
  );
  http.respond("GET", "/vehicles", () => Response.json([]));
});
afterEach(cleanup);

test("pagina localmente os registros do GET /routes e restaura a primeira página", async () => {
  const content = [...firstPage, ...secondPage].map((name, index) =>
    routeResponse(name, `rota-${index}`),
  );
  http.respond("GET", "/routes", () =>
    Response.json({
      content,
      number: 0,
      size: 20,
      totalElements: 7,
      totalPages: 1,
    }),
  );
  render(<Routes />);
  const table = within(screen.getByRole("table"));
  await table.findByRole("row", { name: new RegExp(firstPage[0]) });
  for (const name of firstPage)
    expect(table.getByRole("row", { name: new RegExp(name) })).toBeTruthy();
  for (const name of secondPage)
    expect(table.queryByRole("row", { name: new RegExp(name) })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
  for (const name of secondPage)
    expect(table.getByRole("row", { name: new RegExp(name) })).toBeTruthy();
  for (const name of firstPage)
    expect(table.queryByRole("row", { name: new RegExp(name) })).toBeNull();
  expect(screen.getByText("Mostrando 6-7 de 7 registro(s)")).toBeTruthy();
  expect(http.requests("GET", "/routes")).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "Página anterior" }));
  for (const name of firstPage)
    expect(table.getByRole("row", { name: new RegExp(name) })).toBeTruthy();
  for (const name of secondPage)
    expect(table.queryByRole("row", { name: new RegExp(name) })).toBeNull();
  const requests = http.requests("GET", "/routes");
  expect(requests).toHaveLength(1);
  expect(requests[0].headers.get("Authorization")).toBe(
    "Bearer token-integracao",
  );
});

test("mostra o erro HTTP e mantém a tabela vazia quando a listagem falha", async () => {
  const message = "Listagem de rotas temporariamente indisponível";
  http.respond("GET", "/routes", () =>
    Response.json({ message }, { status: 503 }),
  );
  const rejections: unknown[] = [];
  const recordRejection = (reason: unknown) => rejections.push(reason);
  // A carga inicial deixa a rejeição escapar do efeito. Verifique o defeito
  // nesta execução e remova o listener antes de voltar à suíte.
  process.on("unhandledRejection", recordRejection);
  try {
    render(
      <>
        <Routes />
        <Toaster />
      </>,
    );
    expect(await screen.findByText(message)).toBeTruthy();
    expect(
      within(screen.getByRole("table")).getByText(
        "Nenhuma rota encontrada para os filtros selecionados.",
      ),
    ).toBeTruthy();
    await waitFor(() => expect(rejections).toEqual([new Error(message)]));
  } finally {
    process.off("unhandledRejection", recordRejection);
  }
});
