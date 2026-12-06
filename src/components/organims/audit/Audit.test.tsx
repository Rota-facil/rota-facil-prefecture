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
  vi.mocked(listAudits).mockResolvedValueOnce([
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
  ]);
  render(<Audit />);
  expect(screen.getByText("Carregando registros de auditoria...")).toBeTruthy();
  await screen.findByText("4 registro(s) encontrado(s)");
  filter("Perfil", "Admin");
  expect(screen.getByText("3 registro(s) encontrado(s)")).toBeTruthy();
  filter("Ação", "CREATE");
  expect(screen.getByText("2 registro(s) encontrado(s)")).toBeTruthy();
  filter("Recurso", "ROTAS");

  const table = within(screen.getByRole("table"));
  expect(table.getByText("Rota cadastrada")).toBeTruthy();
  expect(table.queryByText("Viagem cadastrada")).toBeNull();
  expect(screen.getByText("1 registro(s) encontrado(s)")).toBeTruthy();
  expect(listAudits).toHaveBeenCalledTimes(1);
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
