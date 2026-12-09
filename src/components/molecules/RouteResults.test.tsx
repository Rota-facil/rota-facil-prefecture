import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { RouteEntity } from "../../types/entites/RouteEntity";
import HeatMapPreviewPanel from "./heat-map/HeatMapPreviewPanel";
import LeafletHeatMapPreview from "./heat-map/LeafletHeatMapPreview";
import PredictiveAnalysisResult from "./predictive-analysis/PredictiveAnalysisResult";

vi.mock("./heat-map/LeafletHeatMapPreview", () => ({
  default: vi.fn(() => <div data-testid="previa-do-mapa" />),
}));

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
  vi.mocked(LeafletHeatMapPreview).mockClear();
  const html = renderToStaticMarkup(
    <HeatMapPreviewPanel routeLabel="Rota" points={[]} />,
  );

  expect(html).toContain("Selecione uma rota para visualizar o mapa");
  expect(LeafletHeatMapPreview).not.toHaveBeenCalled();
});

test("exibe a prévia da rota com os pontos recebidos e indica que o mapa não foi salvo", () => {
  vi.mocked(LeafletHeatMapPreview).mockClear();
  const points = [{ latitude: -3.73, longitude: -38.52 }];
  const html = renderToStaticMarkup(
    <HeatMapPreviewPanel routeLabel={route.name} points={points} />,
  );

  expect(html).toContain(route.name);
  expect(html).toContain('data-testid="previa-do-mapa"');
  expect(html).toContain("Não salvo");
  expect(html).not.toContain("Selecione uma rota para visualizar o mapa");
  expect(
    vi.mocked(LeafletHeatMapPreview).mock.calls.map(([props]) => props),
  ).toEqual([{ points }]);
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

test("renderiza títulos, recomendações numeradas e observações da resposta em Markdown", () => {
  const interpretation = [
    "# Ajustes da rota",
    "## Prioridade",
    "### Primeiro embarque",
    "- Rever o horário",
    "1. Avisar à escola",
    "**Atenção**",
    "> Conferir a primeira parada.",
    "---",
  ].join("\n\n");
  const html = renderToStaticMarkup(
    <PredictiveAnalysisResult
      routeLabel={route.code}
      selectedRoute={route}
      interpretation={interpretation}
    />,
  );
  expect(html).toMatch(/<h3[^>]*>Ajustes da rota<\/h3>/);
  expect(html).toMatch(/<h3[^>]*>Prioridade<\/h3>/);
  expect(html).toMatch(/<h4[^>]*>Primeiro embarque<\/h4>/);
  expect(html).toMatch(/<ul[^>]*>\s*<li[^>]*>Rever o horário<\/li>/);
  expect(html).toMatch(/<ol[^>]*>\s*<li[^>]*>Avisar à escola<\/li>/);
  expect(html).toMatch(/<strong[^>]*>Atenção<\/strong>/);
  expect(html).toMatch(
    /<blockquote[^>]*>\s*<p>Conferir a primeira parada\.<\/p>/,
  );
  expect(html).toContain("<hr");
});
