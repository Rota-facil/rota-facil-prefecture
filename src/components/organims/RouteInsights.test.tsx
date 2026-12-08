// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  type HeatMapPoint,
  listRouteHeatMapPoints,
} from "@/service/HeatMapService";
import {
  deleteRouteAnalysis,
  generateRouteAnalysis,
  listRouteAnalyses,
  listRoutesSimple,
} from "@/service/RouteService";
import { deferred } from "@/test/deferred.test-support";
import type { PredictiveAnalysisEntity } from "@/types/entites/PredictiveAnalysisEntity";
import type { RouteEntity } from "@/types/entites/RouteEntity";
import HeatMap from "./heat-map/HeatMap";
import PredictiveAnalysis from "./predictive-analysis/PredictiveAnalysis";

const { map, tileLayer, latLngBounds, HeatLayer, circleMarker } = vi.hoisted(
  () => ({
    map: vi.fn(),
    tileLayer: vi.fn(),
    latLngBounds: vi.fn(),
    HeatLayer: vi.fn(),
    circleMarker: vi.fn(),
  }),
);
vi.mock("leaflet", () => ({ map, tileLayer, latLngBounds, circleMarker }));
vi.mock("leaflet.heat", () => ({ HeatLayer }));
vi.mock("@/service/HeatMapService", () => ({
  listRouteHeatMapPoints: vi.fn(),
}));
vi.mock("@/service/RouteService", () => ({
  deleteRouteAnalysis: vi.fn(),
  generateRouteAnalysis: vi.fn(),
  listRouteAnalyses: vi.fn(),
  listRoutesSimple: vi.fn(),
}));

const center: RouteEntity = {
  id: "rota-1",
  name: "Linha Centro",
  code: "R01",
  shift: "MORNING",
  going: "07:00",
  goingFinish: "08:00",
  return_: "12:00",
  returnFinish: "13:00",
  daysOfWeek: ["MONDAY"],
  status: "ACTIVE",
  updatedAtLabel: "Hoje",
  institutions: [],
  boardPoints: [],
  vehicles: [],
};
const north = { ...center, id: "rota-2", name: "Linha Norte", code: "R02" };

beforeEach(() => {
  vi.mocked(listRoutesSimple).mockResolvedValue([center, north]);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function selectNorth() {
  click("Rota");
  expect(
    screen
      .getByRole("option", { name: /Linha Centro/ })
      .getAttribute("aria-selected"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("option", { name: /Linha Norte/ }));
}

test("carrega os pontos da rota escolhida e limpa a prévia ao voltar à rota vazia", async () => {
  const points = [
    { latitude: -3.73, longitude: -38.52 },
    { latitude: -3.75, longitude: -38.54 },
  ];
  const coordinates = points.map(({ latitude, longitude }) => [
    latitude,
    longitude,
  ]);
  const pending = deferred<HeatMapPoint[]>();
  vi.mocked(listRouteHeatMapPoints)
    .mockResolvedValueOnce([])
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce([]);

  const preview = { addLayer: vi.fn(), fitBounds: vi.fn(), remove: vi.fn() };
  const addTile = vi.fn();
  const addMarker = vi.fn();
  const bounds = {};
  map.mockReturnValue(preview);
  tileLayer.mockReturnValue({ addTo: addTile });
  circleMarker.mockReturnValue({ addTo: addMarker });
  latLngBounds.mockReturnValue(bounds);
  HeatLayer.mockImplementation(() => {});

  const empty = "Selecione uma rota para visualizar o mapa";
  render(<HeatMap />);
  await waitFor(() =>
    expect(listRouteHeatMapPoints).toHaveBeenCalledExactlyOnceWith(center.id),
  );
  expect(screen.getByText(empty)).toBeTruthy();
  expect(map).not.toHaveBeenCalled();

  selectNorth();
  expect(listRouteHeatMapPoints).toHaveBeenNthCalledWith(2, north.id);
  expect(screen.getByText(empty)).toBeTruthy();
  await act(async () => pending.resolve(points));

  expect(await screen.findByText("Não salvo")).toBeTruthy();
  expect(screen.getAllByText("L-2")).toHaveLength(2);
  expect(screen.queryByText(empty)).toBeNull();
  await waitFor(() => expect(preview.addLayer).toHaveBeenCalledTimes(1));
  expect(latLngBounds).toHaveBeenCalledExactlyOnceWith(coordinates);
  expect(preview.fitBounds).toHaveBeenCalledExactlyOnceWith(bounds, {
    padding: [42, 42],
    maxZoom: 15,
  });
  expect(HeatLayer).toHaveBeenCalledExactlyOnceWith(
    coordinates.map(([latitude, longitude]) => [latitude, longitude, 1]),
    expect.objectContaining({ radius: 30 }),
  );
  expect(addTile).toHaveBeenCalledExactlyOnceWith(preview);
  expect(circleMarker.mock.calls.map(([point]) => point)).toEqual(coordinates);
  expect(addMarker.mock.calls).toEqual([[preview], [preview]]);

  click("Rota");
  fireEvent.click(screen.getByRole("option", { name: /Linha Centro/ }));
  expect(await screen.findByText(empty)).toBeTruthy();
  expect(screen.queryByText("Não salvo")).toBeNull();
  expect(vi.mocked(listRouteHeatMapPoints).mock.calls).toEqual([
    [center.id],
    [north.id],
    [center.id],
  ]);
  expect(preview.remove).toHaveBeenCalledTimes(1);
});

test("recupera uma análise após erro de geração e permite alternar no histórico", async () => {
  const previous: PredictiveAnalysisEntity = {
    id: "anterior",
    route: north,
    interpretation: "Atraso na primeira parada",
    createdAtLabel: "Ontem",
  };
  const generated = {
    ...previous,
    id: "nova",
    interpretation: "Adicione cinco minutos à primeira parada",
    createdAtLabel: "Hoje",
  };
  vi.mocked(listRouteAnalyses)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([previous]);
  vi.mocked(generateRouteAnalysis)
    .mockRejectedValueOnce(new Error("Dados insuficientes"))
    .mockResolvedValueOnce(generated);
  vi.mocked(deleteRouteAnalysis).mockResolvedValueOnce(undefined);
  render(<PredictiveAnalysis />);
  await waitFor(() =>
    expect(listRouteAnalyses).toHaveBeenCalledExactlyOnceWith(center),
  );
  selectNorth();
  await screen.findByRole("button", { name: /Atraso na primeira parada/ });
  expect(listRouteAnalyses).toHaveBeenNthCalledWith(2, north);

  click("Gerar análise com IA");
  expect(await screen.findByText("Dados insuficientes")).toBeTruthy();
  click("Gerar análise com IA");
  await screen.findByRole("button", { name: /Adicione cinco minutos/ });
  expect(generateRouteAnalysis).toHaveBeenNthCalledWith(2, north);
  expect(screen.queryByText("Dados insuficientes")).toBeNull();

  click(/Atraso na primeira parada/);
  expect(screen.getAllByText(previous.interpretation)).toHaveLength(2);
  fireEvent.click(
    screen.getAllByRole("button", { name: "Excluir análise" })[1],
  );
  await waitFor(() =>
    expect(screen.queryByText(previous.interpretation)).toBeNull(),
  );
  expect(deleteRouteAnalysis).toHaveBeenCalledExactlyOnceWith(
    north.id,
    previous.id,
  );
  expect(screen.getAllByText(generated.interpretation)).toHaveLength(2);
});
