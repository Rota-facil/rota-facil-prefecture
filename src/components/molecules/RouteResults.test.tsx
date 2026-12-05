import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { RouteEntity } from "../../types/entites/RouteEntity";
import HeatMapPreviewPanel from "./heat-map/HeatMapPreviewPanel";
import PredictiveAnalysisResult from "./predictive-analysis/PredictiveAnalysisResult";

const route: RouteEntity = {
  id: "rota-1",
  name: "Linha da Escola",
  code: "R-0001",
  shift: "MORNING",
  going: "07:10",
  return_: "12:30",
  goingFinish: "08:00",
  returnFinish: "13:20",
  daysOfWeek: ["MONDAY"],
  institutions: [],
  boardPoints: [],
  vehicles: [],
  status: "ACTIVE",
  updatedAtLabel: "Cadastrada",
};

test("orienta a selecionar uma rota enquanto ainda não há mapa", () => {
  const html = renderToStaticMarkup(<HeatMapPreviewPanel routeLabel="Rota" />);

  expect(html).toContain("Selecione uma rota e gere o mapa");
  expect(html).not.toContain("<img");
});

test("exibe o mapa com descrição da rota e horário de geração", () => {
  const url = "https://arquivos.example.test/mapa.png";
  const html = renderToStaticMarkup(
    <HeatMapPreviewPanel
      routeLabel={route.name}
      heatMap={{
        id: "mapa-1",
        route,
        preSignedUrlHeatMap: url,
        createdAtLabel: "Gerado agora",
        pointsCount: 0,
      }}
    />,
  );

  expect(html).toContain('alt="Mapa de calor da rota Linha da Escola"');
  expect(html).toContain(`src="${url}"`);
  expect(html).toContain("Gerado agora");
});

test("orienta a gerar uma análise quando a interpretação está vazia", () => {
  const html = renderToStaticMarkup(
    <PredictiveAnalysisResult routeLabel="Rota" interpretation="" />,
  );

  expect(html).toContain("Selecione uma rota e gere a análise");
});

test("exibe a interpretação e identifica a rota selecionada", () => {
  const html = renderToStaticMarkup(
    <PredictiveAnalysisResult
      selectedRoute={route}
      routeLabel={route.code}
      interpretation="Rever o horário no primeiro ponto."
    />,
  );

  expect(html).toContain("Rever o horário no primeiro ponto.");
  expect(html).toContain(route.code);
  expect(html).not.toContain("Selecione uma rota e gere a análise");
});
