// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { UserContext } from "@/context/UserContext";
import { getMetrics } from "@/service/MetricService";
import { fetchTripDetails, listActiveTrips } from "@/service/TripService";
import { tripFixture } from "@/test/trip.test-support";
import { Progress } from "@/types/enums/Progress";
import Home from "./Home";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/service/MetricService", () => ({ getMetrics: vi.fn() }));
vi.mock("@/service/TripService", () => ({
  fetchTripDetails: vi.fn(),
  listActiveTrips: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
});

test("mostra as métricas recebidas, acompanha a viagem escolhida e atualiza o mapa no polling", async () => {
  vi.useFakeTimers();
  const north = {
    ...tripFixture,
    id: "viagem-2",
    code: "V-0002",
    name: "Linha Norte",
    latitude: -6.7,
    longitude: -38.5,
  };
  vi.mocked(getMetrics).mockResolvedValueOnce({
    activeRoutes: 4,
    tripsToday: 5,
    cancelledTrips: 2,
    students: 60,
    drivers: 9,
    vehicles: 8,
    totalTripsStarted: 3,
    percentPointTrips: 92,
    studentsServed: 41,
    tripsInRoute: 1,
    tripsFinishedToday: 2,
    tripsCancelledToday: 2,
    tripsWaiting: 0,
  });
  vi.mocked(listActiveTrips)
    .mockResolvedValueOnce([
      tripFixture,
      north,
      {
        ...north,
        id: "viagem-3",
        name: "Cancelada",
        actualStatus: Progress.CANCELLED,
      },
    ])
    .mockResolvedValueOnce([tripFixture])
    .mockResolvedValueOnce([]);
  vi.mocked(fetchTripDetails).mockResolvedValueOnce(north);
  render(
    <UserContext.Provider value={{ user: null, loading: false, error: null }}>
      <Home />
    </UserContext.Provider>,
  );
  await act(async () => {});
  expect(screen.getByText(/3 viagens em andamento agora, 92%/)).toBeTruthy();
  expect(screen.getByText("2 viagem(ns) em acompanhamento")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Cancelada/ })).toBeNull();
  expect(screen.getByTitle("Mapa operacional da viagem V-0001")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: /Linha Norte/ }));
  expect(
    screen
      .getByTitle("Mapa operacional da viagem V-0002")
      .getAttribute("srcdoc"),
  ).toContain("setView([-6.7, -38.5], 15)");
  fireEvent.click(screen.getByRole("button", { name: "Acompanhar no mapa" }));
  await act(async () => {});
  expect(fetchTripDetails).toHaveBeenCalledExactlyOnceWith(north.id);
  expect(screen.getByTitle("Mapa da viagem V-0002")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Iniciar viagem" })).toBeNull();
  fireEvent.click(
    screen.getAllByRole("button", { name: "Fechar progresso" })[0],
  );
  expect(screen.queryByTitle("Mapa da viagem V-0002")).toBeNull();

  await act(() => vi.advanceTimersByTimeAsync(15_000));
  expect(screen.getByTitle("Mapa operacional da viagem V-0001")).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(15_000));
  expect(screen.getByText("Nenhuma viagem em andamento")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
  expect(push).toHaveBeenCalledExactlyOnceWith("/trips");
});
