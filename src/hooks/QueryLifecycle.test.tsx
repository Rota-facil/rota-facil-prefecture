// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getMetrics } from "@/service/MetricService";
import { listMyNotifications } from "@/service/NotificationService";
import { listRoutes } from "@/service/RouteService";
import { listActiveTrips, listTrips } from "@/service/TripService";
import { deferred } from "@/test/deferred.test-support";
import { UseNotifications } from "./UseNotifications";
import { useRoutes } from "./UseRoutes";
import { useActiveTrips, useTrips } from "./UseTrips";
import { useIsMobile } from "./use-mobile";
import { useMetrics } from "./useMetrics";

vi.mock("@/service/TripService", () => ({
  listTrips: vi.fn(),
  listActiveTrips: vi.fn(),
}));
vi.mock("@/service/RouteService", () => ({ listRoutes: vi.fn() }));
vi.mock("@/service/NotificationService", () => ({
  listMyNotifications: vi.fn(),
}));
vi.mock("@/service/MetricService", () => ({ getMetrics: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function page(number: number, size = 4) {
  return {
    content: [],
    page: { number, size, totalElements: 10, totalPages: 3 },
  };
}

test("viagens ativas se recuperam no polling e param na desmontagem", async () => {
  vi.useFakeTimers();
  const error = new Error("Serviço indisponível");
  const request = vi.mocked(listActiveTrips);
  request.mockRejectedValueOnce(error).mockResolvedValueOnce([]);
  const { result, unmount } = renderHook(() => useActiveTrips(1000));

  expect(result.current.loading).toBe(true);
  await act(async () => {});
  expect(result.current).toMatchObject({ loading: false, error });

  await act(() => vi.advanceTimersByTimeAsync(999));
  expect(request).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(result.current).toEqual({ trips: [], loading: false, error: null });

  unmount();
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(request).toHaveBeenCalledTimes(2);
});

test("viagens paginadas descartam a resposta da página anterior", async () => {
  const previous = deferred<Awaited<ReturnType<typeof listTrips>>>();
  const request = vi.mocked(listTrips);
  request
    .mockReturnValueOnce(previous.promise)
    .mockResolvedValueOnce(page(1, 7));
  const { result, rerender } = renderHook(
    ({ number, size }) => useTrips(number, size),
    { initialProps: { number: 0, size: 4 } },
  );

  rerender({ number: 1, size: 7 });
  await waitFor(() => expect(result.current.tripPage).toEqual(page(1, 7)));
  await act(async () => previous.resolve(page(0)));
  expect(request.mock.calls).toEqual([
    [0, 4],
    [1, 7],
  ]);
  expect(result.current).toEqual({
    tripPage: page(1, 7),
    error: null,
    loading: false,
  });
});

test("viagens paginadas só fazem polling com o intervalo configurado", async () => {
  vi.useFakeTimers();
  const request = vi.mocked(listTrips).mockResolvedValue(page(0));
  const { rerender, unmount } = renderHook(
    (interval: number | undefined) => useTrips(0, 4, interval),
    { initialProps: undefined },
  );

  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(request).toHaveBeenCalledTimes(1);
  rerender(2000);
  await act(() => vi.advanceTimersByTimeAsync(1999));
  expect(request).toHaveBeenCalledTimes(2);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(request).toHaveBeenCalledTimes(3);
  unmount();
  await act(() => vi.advanceTimersByTimeAsync(4000));
  expect(request).toHaveBeenCalledTimes(3);
});

const paginatedQueries = [
  {
    name: "rotas",
    request: vi.mocked(listRoutes),
    useQuery: (number: number, size: number) => {
      const { pageRoutes, ...state } = useRoutes(number, size);
      return { ...state, data: pageRoutes };
    },
  },
  {
    name: "notificações",
    request: vi.mocked(listMyNotifications),
    useQuery: (number: number, size: number) => {
      const { notificationsPage, ...state } = UseNotifications(number, size);
      return { ...state, data: notificationsPage };
    },
  },
];

test.each(paginatedQueries)(
  "$name expõe falha e recupera ao trocar de página e tamanho",
  async ({ request, useQuery }) => {
    const error = new Error("Falha na consulta");
    request.mockRejectedValueOnce(error).mockResolvedValueOnce(page(2, 7));
    const { result, rerender } = renderHook(
      ({ number, size }) => useQuery(number, size),
      { initialProps: { number: 0, size: 4 } },
    );

    await waitFor(() =>
      expect(result.current).toEqual({ data: null, loading: false, error }),
    );
    rerender({ number: 2, size: 7 });
    await waitFor(() =>
      expect(result.current).toEqual({
        data: page(2, 7),
        loading: false,
        error: null,
      }),
    );
    expect(request.mock.calls).toEqual([
      [0, 4],
      [2, 7],
    ]);
  },
);

describe.each(paginatedQueries)("$name", ({ request, useQuery }) => {
  test.each([
    { outcome: "sucesso", previousFirst: true },
    { outcome: "erro", previousFirst: true },
    { outcome: "sucesso", previousFirst: false },
    { outcome: "erro", previousFirst: false },
  ])(
    "ignora $outcome da página anterior (resposta anterior primeiro: $previousFirst)",
    async ({ outcome, previousFirst }) => {
      const previous = deferred<ReturnType<typeof page>>();
      const current = deferred<ReturnType<typeof page>>();
      request
        .mockReturnValueOnce(previous.promise)
        .mockReturnValueOnce(current.promise);
      const { result, rerender } = renderHook(
        (number: number) => useQuery(number, 4),
        { initialProps: 0 },
      );

      function finishPrevious() {
        if (outcome === "sucesso") previous.resolve(page(0));
        else previous.reject(new Error("Falha da página anterior"));
      }

      rerender(1);
      if (previousFirst) {
        await act(async () => finishPrevious());
        expect(result.current).toEqual({
          data: null,
          loading: true,
          error: null,
        });
      }

      await act(async () => current.resolve(page(1)));
      if (!previousFirst) await act(async () => finishPrevious());

      expect(result.current).toEqual({
        data: page(1),
        loading: false,
        error: null,
      });
      expect(request.mock.calls).toEqual([
        [0, 4],
        [1, 4],
      ]);
    },
  );
});

test("métricas saem do carregamento após falha", async () => {
  const error = new Error("Sem métricas");
  vi.mocked(getMetrics).mockRejectedValueOnce(error);
  const { result } = renderHook(useMetrics);
  expect(result.current.loading).toBe(true);
  await waitFor(() =>
    expect(result.current).toEqual({ metrics: null, loading: false, error }),
  );
});

test("métricas disponibilizam os dados após carregar", async () => {
  const metrics = {
    activeRoutes: 2,
    tripsToday: 4,
    cancelledTrips: 1,
    students: 20,
    drivers: 3,
    vehicles: 5,
    totalTripsStarted: 3,
    percentPointTrips: 75,
    studentsServed: 16,
    tripsInRoute: 1,
    tripsFinishedToday: 2,
    tripsCancelledToday: 1,
    tripsWaiting: 0,
  };
  vi.mocked(getMetrics).mockResolvedValueOnce(metrics);
  const { result } = renderHook(useMetrics);
  await waitFor(() =>
    expect(result.current).toEqual({ metrics, loading: false, error: null }),
  );
});

test("viewport muda entre 767 px e 768 px e remove o listener", () => {
  const media = new EventTarget();
  const removeListener = vi.spyOn(media, "removeEventListener");
  const matchMedia = vi.fn(() => media);
  vi.stubGlobal("matchMedia", matchMedia);
  vi.stubGlobal("innerWidth", 767);
  const { result, unmount } = renderHook(useIsMobile);
  expect(matchMedia).toHaveBeenCalledWith("(max-width: 767px)");
  expect(result.current).toBe(true);

  vi.stubGlobal("innerWidth", 768);
  act(() => {
    media.dispatchEvent(new Event("change"));
  });
  expect(result.current).toBe(false);
  unmount();
  expect(removeListener).toHaveBeenCalledWith("change", expect.any(Function));
});
