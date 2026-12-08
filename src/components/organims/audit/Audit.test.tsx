// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { listAudits } from "@/service/AuditService";
import type { AuditEntity } from "@/types/entites/AuditEntity";
import Audit from "./audit";

vi.mock("@/service/AuditService", () => ({ listAudits: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const created: AuditEntity = {
  id: "log-1",
  userId: "usuario-1",
  email: "ana@example.test",
  role: "ADMIN",
  actionTitle: "Rota cadastrada",
  actionType: "CREATE",
  resourceName: "ROTAS",
  resourceId: "rota-1",
  date: "15/07/2026",
};

function filter(name: string, option: string) {
  fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.click(screen.getByRole("button", { name: option }));
}

test("combina filtros de perfil, ação e recurso sem consultar novamente o serviço", async () => {
  vi.mocked(listAudits).mockResolvedValueOnce({
    content: [
      created,
      {
        ...created,
        id: "log-2",
        actionTitle: "Rota atualizada",
        actionType: "UPDATE",
      },
      {
        ...created,
        id: "log-3",
        actionTitle: "Viagem cadastrada",
        resourceName: "VIAGENS",
      },
      {
        ...created,
        id: "log-4",
        actionTitle: "Rota da prefeitura cadastrada",
        role: "PREFECTURE",
      },
    ],
    page: { number: 0, size: 6, totalElements: 4, totalPages: 1 },
  });
  render(<Audit />);
  expect(screen.getByText("Carregando registros de auditoria...")).toBeTruthy();
  await screen.findByText("4 registro(s) encontrado(s)");
  const table = within(screen.getByRole("table"));
  expect(table.getAllByRole("row")).toHaveLength(5);
  filter("Perfil", "Admin");
  expect(table.getAllByRole("row")).toHaveLength(4);
  expect(table.queryByText("Rota da prefeitura cadastrada")).toBeNull();
  filter("Ação", "CREATE");
  expect(table.getAllByRole("row")).toHaveLength(3);
  expect(table.queryByText("Rota atualizada")).toBeNull();
  filter("Recurso", "ROTAS");
  expect(table.getAllByRole("row")).toHaveLength(2);
  expect(table.getByText("Rota cadastrada")).toBeTruthy();
  expect(table.queryByText("Viagem cadastrada")).toBeNull();
  expect(screen.getByText("4 registro(s) encontrado(s)")).toBeTruthy();
  expect(listAudits).toHaveBeenCalledExactlyOnceWith({ page: 0, size: 6 });
});

test("consulta a próxima página da auditoria e volta à primeira", async () => {
  const firstPage = {
    content: Array.from({ length: 6 }, (_, index) => ({
      ...created,
      id: `log-${index + 1}`,
      actionTitle: `Ação ${index + 1}`,
    })),
    page: { number: 0, size: 6, totalElements: 7, totalPages: 2 },
  };
  vi.mocked(listAudits)
    .mockResolvedValueOnce(firstPage)
    .mockResolvedValueOnce({
      content: [{ ...created, id: "log-7", actionTitle: "Ação 7" }],
      page: { ...firstPage.page, number: 1 },
    })
    .mockResolvedValueOnce(firstPage);

  render(<Audit />);
  const table = within(screen.getByRole("table"));
  await table.findByText("Ação 1");
  expect(table.getAllByRole("row")).toHaveLength(7);
  fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
  await table.findByText("Ação 7");
  expect(table.queryByText("Ação 1")).toBeNull();
  expect(screen.getByText("Mostrando 7-7 de 7 registro(s)")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Página anterior" }));
  await table.findByText("Ação 1");
  expect(table.queryByText("Ação 7")).toBeNull();
  expect(vi.mocked(listAudits).mock.calls).toEqual([
    [{ page: 0, size: 6 }],
    [{ page: 1, size: 6 }],
    [{ page: 0, size: 6 }],
  ]);
});

test("exibe o erro de consulta no corpo da tabela", async () => {
  vi.mocked(listAudits).mockRejectedValueOnce(
    new Error("Auditoria indisponível"),
  );
  render(<Audit />);
  expect(
    await within(screen.getByRole("table")).findByText(
      "Auditoria indisponível",
    ),
  ).toBeTruthy();
  expect(screen.queryByText("Carregando registros de auditoria...")).toBeNull();
});
