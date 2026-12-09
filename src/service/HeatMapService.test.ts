import { expect, test, vi } from "vitest";
import { mockHttp } from "../test/http.test-support";
import type { RouteEntity } from "../types/entites/RouteEntity";
import {
  deleteRouteHeatMap,
  generateRouteHeatMap,
  listRouteHeatMapPoints,
  listRouteHeatMaps,
} from "./HeatMapService";

const { fetchMock, expectRequest } = mockHttp();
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
  vehicles: [],
  boardPoints: [
    {
      boardPointId: "ponto-1",
      name: "Praça Central",
      boardTimeGoing: "07:20",
      boardTimeFinish: "13:15",
    },
  ],
  status: "ACTIVE",
  updatedAtLabel: "Cadastrada",
};
const url = "https://arquivos.example.test/mapa.html";

test.each([
  ["2026-07-15T14:35:00", "15/07/2026, 14:35", new Date(2026, 6, 15, 14, 35)],
  [null, "Gerado recentemente", undefined],
  ["inválida", "Gerado recentemente", undefined],
])(
  "associa o mapa à rota e mapeia a data %j",
  async (createdAt, createdAtLabel, date) => {
    fetchMock.mockResolvedValueOnce(
      Response.json([{ id: "mapa-1", presignedUrl: url, createdAt }]),
    );

    await expect(listRouteHeatMaps(route)).resolves.toEqual([
      {
        id: "mapa-1",
        route,
        preSignedUrlHeatMap: url,
        createdAtLabel,
        createdAt: date,
        pointsCount: 1,
      },
    ]);
    expectRequest("/files/heat-map/rota-1/all");
  },
);

test("devolve o mapa recém-gerado com seu horário e a contagem de pontos", async () => {
  const now = new Date("2026-07-15T14:35:00Z");
  vi.useFakeTimers();
  try {
    vi.setSystemTime(now);
    fetchMock.mockResolvedValueOnce(
      Response.json({ preSignedUrlHeatMap: url }),
    );

    await expect(generateRouteHeatMap(route)).resolves.toEqual({
      id: `generated-${now.getTime()}`,
      route,
      preSignedUrlHeatMap: url,
      createdAtLabel: "Gerado agora",
      createdAt: now,
      pointsCount: 1,
    });
    expectRequest("/routes/heat-map/rota-1", "POST");
  } finally {
    vi.useRealTimers();
  }
});

test("exclui o mapa selecionado", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(deleteRouteHeatMap("mapa-1")).resolves.toBeUndefined();
  expectRequest("/files/heat-map/mapa-1", "DELETE");
});

test("informa falha ao gerar o mapa de calor", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

  await expect(generateRouteHeatMap(route)).rejects.toThrow(
    new Error("Erro ao gerar mapa de calor da rota"),
  );
});

test.each([{ points: [] }, { points: [{ latitude: -6.8, longitude: -38.6 }] }])(
  "consulta os pontos para a prévia local (%j)",
  async ({ points }) => {
    fetchMock.mockResolvedValueOnce(Response.json(points));

    await expect(listRouteHeatMapPoints(route.id)).resolves.toEqual(points);
    expectRequest("/routes/heat-map/rota-1/points");
  },
);
