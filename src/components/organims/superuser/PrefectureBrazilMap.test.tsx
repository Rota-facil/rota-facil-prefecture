// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { PrefectureApplicationSummary } from "@/types/PrefectureApplication";
import PrefectureBrazilMap from "./PrefectureBrazilMap";

const polygon = [
  [
    [-40, -4],
    [-39, -4],
    [-39, -5],
    [-40, -4],
  ],
];
const features = [
  {
    properties: { nome: "Ceará", sigla: "ce" },
    geometry: { type: "Polygon", coordinates: polygon },
  },
  {
    properties: { nome: "Paraná", "hc-key": "br-pr" },
    geometry: { type: "MultiPolygon", coordinates: [polygon] },
  },
  {
    properties: { nome: "Bahia", sigla: "BA" },
    geometry: { type: "Polygon", coordinates: polygon },
  },
];
const application: PrefectureApplicationSummary = {
  id: "pendente",
  name: "Prefeitura em análise",
  municipality: "Aurora",
  state: "CE",
  region: "NORTH_EAST",
  institutionalEmail: "contato@example.test",
  institutionalPhone: "",
  responsibleName: "Ana",
  responsibleEmail: "ana@example.test",
  responsiblePhone: "",
  status: "ANALYSIS",
  createdAt: "",
  updatedAt: "",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("carrega o mapa, seleciona estados e filtra os destinos por situação", async () => {
  const fetchMap = vi.fn().mockResolvedValue(Response.json({ features }));
  vi.stubGlobal("fetch", fetchMap);
  render(
    <PrefectureBrazilMap
      prefectures={[
        ...Array.from({ length: 11 }, (_, index) => ({
          id: `cidade-${index}`,
          name: `Cidade ${index}`,
          uf: " Ceará ",
          region: "Nordeste",
        })),
        { id: "legado", name: "Município legado", uf: null, region: "" },
      ]}
      applications={[
        application,
        {
          ...application,
          id: "recusada",
          name: "Prefeitura rejeitada",
          state: "PR",
          status: "REJECTED",
        },
        {
          ...application,
          id: "duplicada",
          name: "Solicitação aprovada",
          status: "APPROVED",
        },
      ]}
      loading={false}
    />,
  );
  expect(screen.getByText(/registro antigo sem UF informada/)).toBeTruthy();
  const map = within(
    await screen.findByRole("img", { name: /Mapa do Brasil/ }),
  );
  expect(fetchMap).toHaveBeenCalledExactlyOnceWith(
    "/maps/brazil-states.geojson",
  );
  const ceara = map.getByRole("button", { name: "Ceará (CE)" });
  const parana = map.getByRole("button", { name: "Paraná (PR)" });
  expect(ceara.getAttribute("d")).toMatch(/^M/);
  expect(parana.getAttribute("d")).toMatch(/^M/);
  expect(ceara.getAttribute("fill")).not.toBe(parana.getAttribute("fill"));

  fireEvent.click(ceara);
  expect(screen.getByRole("heading", { name: "12 resultados" })).toBeTruthy();
  expect(screen.getByText("Mostrando 10 de 12 prefeituras.")).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /Cidade 0/ }).getAttribute("href"),
  ).toBe("/superuser/prefectures/cidade-0");
  expect(screen.queryByRole("link", { name: /Cidade 10/ })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /Em análise/ }));
  expect(screen.getByText("Escolha um estado no mapa")).toBeTruthy();
  fireEvent.keyDown(ceara, { key: "Enter" });
  expect(screen.getByRole("heading", { name: "1 resultado" })).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: /Prefeitura em análise/ })
      .getAttribute("href"),
  ).toBe("/prefecture-applications/pendente");
  expect(
    screen
      .getByRole("link", { name: "Ver todas neste estado" })
      .getAttribute("href"),
  ).toBe("/superuser/prefectures?uf=CE");
  expect(screen.queryByRole("link", { name: /Cidade 0/ })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /Rejeitadas/ }));
  fireEvent.keyDown(parana, { key: " " });
  expect(
    screen
      .getByRole("link", { name: /Prefeitura rejeitada/ })
      .getAttribute("href"),
  ).toBe("/prefecture-applications/recusada");
  fireEvent.click(map.getByRole("button", { name: "Bahia (BA)" }));
  expect(
    screen.getByText(
      "Nenhuma prefeitura encontrada neste estado para o filtro atual.",
    ),
  ).toBeTruthy();
});

test("distingue carregamento, falha geográfica e erro da consulta", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new Error("Fixture indisponível")),
  );
  const { rerender } = render(
    <PrefectureBrazilMap prefectures={[]} applications={[]} loading />,
  );
  expect(
    screen.getByText("Carregando distribuição territorial..."),
  ).toBeTruthy();
  rerender(
    <PrefectureBrazilMap prefectures={[]} applications={[]} loading={false} />,
  );
  expect(
    await screen.findByText("Não foi possível carregar o mapa dos estados."),
  ).toBeTruthy();
  rerender(
    <PrefectureBrazilMap
      prefectures={[]}
      applications={[]}
      loading={false}
      error="Falha ao buscar prefeituras"
    />,
  );
  expect(screen.getByText("Falha ao buscar prefeituras")).toBeTruthy();
  expect(screen.queryByRole("img", { name: /Mapa do Brasil/ })).toBeNull();
});
