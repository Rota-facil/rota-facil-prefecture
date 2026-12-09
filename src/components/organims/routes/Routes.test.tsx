// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { listBoardPoints } from "@/service/BoardPointService";
import { listInstitutions } from "@/service/InstitutionService";
import {
  addRoute,
  deleteRoute,
  listRoutesSimple,
  updateRoute,
} from "@/service/RouteService";
import { listVehicles } from "@/service/VehicleService";
import { tripFixture } from "@/test/trip.test-support";
import type { RouteEntity } from "@/types/entites/RouteEntity";
import Routes from "./Routes";

vi.mock("@/service/RouteService", () => ({
  addRoute: vi.fn(),
  deleteRoute: vi.fn(),
  listRoutesSimple: vi.fn(),
  updateRoute: vi.fn(),
}));
vi.mock("@/service/BoardPointService", () => ({ listBoardPoints: vi.fn() }));
vi.mock("@/service/InstitutionService", () => ({ listInstitutions: vi.fn() }));
vi.mock("@/service/VehicleService", () => ({ listVehicles: vi.fn() }));

const center: RouteEntity = {
  id: "rota-centro",
  code: "R01",
  name: "Linha Centro",
  shift: "MORNING",
  going: "07:00",
  goingFinish: "08:00",
  return_: "12:00",
  returnFinish: "13:00",
  daysOfWeek: ["MONDAY"],
  status: "ACTIVE",
  updatedAtLabel: "Hoje",
  institutions: [
    {
      id: "antigo",
      name: "Escola Aurora",
      institutionGoing: "07:50",
      institutionFinish: "12:10",
    },
  ],
  boardPoints: [
    {
      boardPointId: "antigo",
      name: "Praça",
      boardTimeGoing: "07:05",
      boardTimeFinish: "12:55",
    },
  ],
  vehicles: [{ id: "veiculo-1", label: "ABC1D23" }],
};

beforeEach(() => {
  vi.mocked(listRoutesSimple).mockResolvedValue([center]);
  vi.mocked(listVehicles).mockResolvedValue([tripFixture.vehicle]);
  vi.mocked(listInstitutions).mockResolvedValue([
    {
      id: "escola-1",
      name: "Escola Aurora",
      latitude: -6,
      longitude: -38,
      routeCount: 1,
      routes: [],
    },
  ]);
  vi.mocked(listBoardPoints).mockResolvedValue({
    content: [
      {
        id: "ponto-1",
        name: "Praça",
        latitude: -6,
        longitude: -38,
        createdAtLabel: "Hoje",
        routeCount: 1,
      },
    ],
    page: { number: 0, size: 100, totalPages: 1, totalElements: 1 },
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("edita a rota usando os IDs atuais das associações e recarrega a listagem", async () => {
  const updated = { ...center, name: "Linha Centro Leste" };
  vi.mocked(updateRoute).mockResolvedValueOnce(updated);
  vi.mocked(listRoutesSimple)
    .mockResolvedValueOnce([center])
    .mockResolvedValueOnce([updated]);
  render(<Routes />);
  await screen.findByText(center.name);
  expect(listBoardPoints).toHaveBeenCalledExactlyOnceWith(0, 100);
  click("Editar");
  expect(screen.getByDisplayValue("Escola Aurora")).toBeTruthy();
  expect(screen.getByDisplayValue("Praça")).toBeTruthy();
  fireEvent.change(screen.getByDisplayValue(center.name), {
    target: { value: updated.name },
  });
  click("Salvar rota");

  expect(updateRoute).toHaveBeenCalledExactlyOnceWith(center.id, {
    name: updated.name,
    shift: "MORNING",
    going: "07:00",
    goingFinish: "08:00",
    return_: "12:00",
    returnFinish: "13:00",
    daysOfWeek: ["MONDAY"],
    institutions: [
      {
        institutionId: "escola-1",
        institutionGoing: "07:50",
        institutionFinish: "12:10",
      },
    ],
    boardPoints: [
      {
        boardPointId: "ponto-1",
        boardTimeGoing: "07:05",
        boardTimeFinish: "12:55",
      },
    ],
    vehicles: ["veiculo-1"],
  });
  await within(screen.getByRole("table")).findByText(updated.name);
  expect(screen.queryByRole("button", { name: "Salvar rota" })).toBeNull();
});

test("cria uma rota com os recursos disponíveis e exige confirmação para excluí-la", async () => {
  const created = { ...center, id: "rota-sul", code: "R02", name: "Linha Sul" };
  vi.mocked(addRoute).mockResolvedValueOnce(created);
  vi.mocked(deleteRoute).mockResolvedValueOnce(undefined);
  vi.mocked(listRoutesSimple)
    .mockResolvedValueOnce([center])
    .mockResolvedValueOnce([center, created])
    .mockResolvedValueOnce([center]);
  render(<Routes />);
  await screen.findByText(center.name);
  click("Nova rota");
  fireEvent.change(screen.getByPlaceholderText("Centro -> E.M. João Paulo"), {
    target: { value: created.name },
  });
  click("Criar rota");
  const table = within(screen.getByRole("table"));
  await table.findByText(created.name);
  expect(addRoute).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      name: created.name,
      vehicles: ["veiculo-1"],
      institutions: [
        {
          institutionId: "escola-1",
          institutionGoing: "06:30",
          institutionFinish: "12:00",
        },
      ],
    }),
  );
  const row = within(table.getByRole("row", { name: /Linha Sul/ }));
  fireEvent.click(row.getByRole("button", { name: "Excluir" }));
  click("Cancelar");
  expect(deleteRoute).not.toHaveBeenCalled();
  fireEvent.click(row.getByRole("button", { name: "Excluir" }));
  expect(screen.getByText(/Deseja excluir a rota R02/)).toBeTruthy();
  click("Excluir rota");

  await waitFor(() => expect(table.queryByText(created.name)).toBeNull());
  expect(deleteRoute).toHaveBeenCalledExactlyOnceWith(created.id);
  expect(listRoutesSimple).toHaveBeenCalledTimes(3);
});

test("combina filtros de turno e status sobre a lista recebida", async () => {
  vi.mocked(listRoutesSimple).mockResolvedValueOnce([
    center,
    {
      ...center,
      id: "rota-norte",
      name: "Linha Norte",
      shift: "NIGHT",
      status: "PAUSED",
    },
  ]);
  render(<Routes />);
  await screen.findByText("Linha Norte");
  click("Turno");
  click("Noturno");
  expect(screen.getByText("Linha Norte")).toBeTruthy();
  expect(screen.queryByText("Linha Centro")).toBeNull();
  click("Status");
  click("Ativas");
  expect(
    screen.getByText("Nenhuma rota encontrada para os filtros selecionados."),
  ).toBeTruthy();
  click("Status");
  click("Pausadas");
  expect(screen.getByText("Linha Norte")).toBeTruthy();
  expect(listRoutesSimple).toHaveBeenCalledTimes(1);
});
