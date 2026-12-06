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
  deleteRouteHeatMap,
  generateRouteHeatMap,
  listRouteHeatMaps,
} from "@/service/HeatMapService";
import {
  deleteRouteAnalysis,
  generateRouteAnalysis,
  listRouteAnalyses,
  listRoutesSimple,
} from "@/service/RouteService";
import { deferred } from "@/test/deferred.test-support";
import type { HeatMapEntity } from "@/types/entites/HeatMapEntity";
import type { PredictiveAnalysisEntity } from "@/types/entites/PredictiveAnalysisEntity";
import type { RouteEntity } from "@/types/entites/RouteEntity";
import HeatMap from "./heat-map/HeatMap";
import PredictiveAnalysis from "./predictive-analysis/PredictiveAnalysis";

vi.mock("@/service/HeatMapService", () => ({
  deleteRouteHeatMap: vi.fn(),
  generateRouteHeatMap: vi.fn(),
  listRouteHeatMaps: vi.fn(),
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

test("gera mapa da rota escolhida e retorna ao mapa anterior após excluir a seleção", async () => {
  const previous: HeatMapEntity = {
    id: "anterior",
    route: north,
    preSignedUrlHeatMap: "https://example.test/old.png",
    createdAtLabel: "Ontem",
    pointsCount: 3,
  };
  const generated = {
    ...previous,
    id: "novo",
    preSignedUrlHeatMap: "https://example.test/new.png",
    pointsCount: 6,
    createdAtLabel: "Hoje",
  };
  const pending = deferred<HeatMapEntity>();
  vi.mocked(listRouteHeatMaps)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([previous])
    .mockResolvedValueOnce([generated, previous]);
  vi.mocked(generateRouteHeatMap).mockReturnValueOnce(pending.promise);
  vi.mocked(deleteRouteHeatMap).mockResolvedValueOnce(undefined);
  render(<HeatMap />);
  expect(
    await screen.findByText(
      "Nenhum mapa de calor foi gerado para esta rota ainda.",
    ),
  ).toBeTruthy();
  expect(listRouteHeatMaps).toHaveBeenCalledExactlyOnceWith(center);
  selectNorth();
  const alt = "Mapa de calor da rota Linha Norte";
  expect(
    (await screen.findByRole("img", { name: alt })).getAttribute("src"),
  ).toBe(previous.preSignedUrlHeatMap);

  click("Gerar mapa da rota");
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Gerando mapa..." })
      .disabled,
  ).toBe(true);
  expect(generateRouteHeatMap).toHaveBeenCalledExactlyOnceWith(north);
  await act(async () => pending.resolve(generated));
  expect(screen.getByRole("img", { name: alt }).getAttribute("src")).toBe(
    generated.preSignedUrlHeatMap,
  );
  expect(listRouteHeatMaps).toHaveBeenNthCalledWith(3, north);

  click(/3 ponto\(s\) considerados/);
  expect(screen.getByRole("img", { name: alt }).getAttribute("src")).toBe(
    previous.preSignedUrlHeatMap,
  );
  fireEvent.click(
    screen.getAllByRole("button", { name: "Excluir mapa de calor" })[1],
  );
  await waitFor(() =>
    expect(screen.getByRole("img", { name: alt }).getAttribute("src")).toBe(
      generated.preSignedUrlHeatMap,
    ),
  );
  expect(deleteRouteHeatMap).toHaveBeenCalledExactlyOnceWith(previous.id);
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
