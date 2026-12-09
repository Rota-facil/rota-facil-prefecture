// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getMetrics } from "@/service/MetricService";
import { listRoutesSimple } from "@/service/RouteService";
import {
  createTrip,
  deleteTrip,
  fetchTripDetails,
  listTrips,
  startTrip,
} from "@/service/TripService";
import { tripFixture } from "@/test/trip.test-support";
import { Progress } from "@/types/enums/Progress";
import Trips from "./Trips";

vi.mock("@/service/MetricService", () => ({ getMetrics: vi.fn() }));
vi.mock("@/service/RouteService", () => ({ listRoutesSimple: vi.fn() }));
vi.mock("@/service/TripService", () => ({
  createTrip: vi.fn(),
  deleteTrip: vi.fn(),
  fetchTripDetails: vi.fn(),
  listTrips: vi.fn(),
  startTrip: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const waiting = { ...tripFixture, actualStatus: Progress.NOT_STARTED };
const north = { ...waiting, id: "viagem-2", name: "Linha Norte" };
const route = {
  ...tripFixture.route,
  shift: "MORNING" as const,
  institutions: [],
  boardPoints: [],
  daysOfWeek: [],
  vehicles: [{ id: "veiculo-1", label: "ABC1D23" }],
  status: "ACTIVE" as const,
  updatedAtLabel: "Cadastrada",
};
const metrics = {
  activeRoutes: 1,
  tripsToday: 1,
  cancelledTrips: 0,
  students: 24,
  drivers: 1,
  vehicles: 1,
  totalTripsStarted: 0,
  percentPointTrips: 0,
  studentsServed: 0,
  tripsInRoute: 0,
  tripsFinishedToday: 0,
  tripsCancelledToday: 0,
  tripsWaiting: 1,
};

beforeEach(() => {
  vi.mocked(getMetrics).mockResolvedValue(metrics);
  vi.mocked(listRoutesSimple).mockResolvedValue([route]);
  vi.mocked(listTrips).mockImplementation(async (number, size) => ({
    content: [number === 0 ? waiting : north],
    page: { number, size, totalElements: 6, totalPages: 2 },
  }));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("inicia a viagem selecionada e atualiza a lista mesmo quando o detalhe falha", async () => {
  const started = { ...waiting, actualStatus: Progress.STARTED };
  vi.mocked(startTrip).mockResolvedValueOnce(started);
  vi.mocked(fetchTripDetails)
    .mockResolvedValueOnce(waiting)
    .mockRejectedValueOnce(new Error("Detalhe indisponível"))
    .mockResolvedValueOnce(started);

  render(<Trips />);
  await screen.findByText(waiting.name);
  click("Acompanhar no mapa");
  await screen.findByText("Distância indisponível");
  click("Iniciar viagem");

  await waitFor(() =>
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(
      "Viagem iniciada com sucesso.",
    ),
  );
  expect(startTrip).toHaveBeenCalledExactlyOnceWith(waiting.id);
  expect(fetchTripDetails).toHaveBeenNthCalledWith(2, waiting.id);
  expect(getMetrics).toHaveBeenCalledTimes(2);
  expect(within(screen.getByRole("table")).getByText("Em rota")).toBeTruthy();
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Iniciar viagem" })).toBeNull(),
  );
});

test("volta à primeira página ao excluir o último item da segunda", async () => {
  vi.mocked(deleteTrip).mockResolvedValueOnce(undefined);
  render(<Trips />);
  await screen.findByText(waiting.name);
  click("Próxima página");
  await screen.findByText(north.name);
  expect(listTrips).toHaveBeenNthCalledWith(2, 1, 5);

  click("Excluir viagem");
  click("Cancelar");
  expect(deleteTrip).not.toHaveBeenCalled();
  click("Excluir viagem");
  expect(screen.getByText(/Deseja excluir a viagem Linha Norte/)).toBeTruthy();
  const confirm = screen
    .getAllByRole("button", { name: "Excluir viagem" })
    .at(-1);
  if (!confirm) throw new Error("Confirmação de exclusão ausente");
  fireEvent.click(confirm);
  await screen.findByText(waiting.name);
  expect(deleteTrip).toHaveBeenCalledExactlyOnceWith(north.id);
  expect(listTrips).toHaveBeenNthCalledWith(3, 0, 5);
  expect(screen.queryByText(north.name)).toBeNull();
});

test("mantém a criação aberta após falha e retorna à primeira página ao salvar", async () => {
  vi.mocked(createTrip)
    .mockRejectedValueOnce(new Error("Falha no cadastro"))
    .mockResolvedValueOnce(undefined);
  render(<Trips />);
  await screen.findByText(waiting.name);
  click("Próxima página");
  await screen.findByText(north.name);
  click("Nova viagem");
  fireEvent.change(screen.getByRole("combobox", { name: "Rota" }), {
    target: { value: route.id },
  });
  fireEvent.change(
    screen.getByRole("combobox", { name: "Veículo associado" }),
    { target: { value: "veiculo-1" } },
  );

  click("Criar viagem");
  await screen.findByRole("button", { name: "Criar viagem" });
  expect(listTrips).toHaveBeenCalledTimes(2);
  click("Criar viagem");

  await screen.findByText(waiting.name);
  expect(vi.mocked(createTrip).mock.calls).toEqual(
    Array.from({ length: 2 }, () => [
      {
        routeId: route.id,
        vehicleId: "veiculo-1",
        name: undefined,
      },
    ]),
  );
  expect(listTrips).toHaveBeenNthCalledWith(3, 0, 5);
  expect(screen.queryByRole("combobox", { name: "Rota" })).toBeNull();
});

test("filtra viagens por status e recupera a lista ao limpar o filtro", async () => {
  render(<Trips />);
  await screen.findByText(waiting.name);
  click("Status da viagem");
  click("Finalizadas");
  expect(
    screen.getByText("Nenhuma viagem encontrada para o status selecionado."),
  ).toBeTruthy();
  click("Status da viagem");
  click("Todos os status");
  expect(screen.getByText(waiting.name)).toBeTruthy();
  expect(listTrips).toHaveBeenCalledExactlyOnceWith(0, 5);
});
