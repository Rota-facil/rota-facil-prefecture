import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import type { CreateRouteRequest } from "../types/request/RouteRequest";
import {
  addRoute,
  deleteRoute,
  deleteRouteAnalysis,
  generateRouteAnalysis,
  listRouteAnalyses,
  listRoutes,
  listRoutesSimple,
  updateRoute,
} from "./RouteService";

const { fetchMock, expectRequest } = mockHttp();
const request: CreateRouteRequest = {
  name: "Linha da Escola",
  shift: "MORNING",
  going: "07:10",
  return_: "12:30",
  goingFinish: "08:00",
  returnFinish: "13:20",
  daysOfWeek: ["MONDAY"],
  vehicles: ["veiculo-1"],
  institutions: [],
  boardPoints: [],
};
const rawRoute = {
  ...request,
  id: "abcd-rota",
  going: "07:10:00",
  return_: "12:30:00",
  goingFinish: "08:00:00",
  returnFinish: "13:20:00",
  institutions: [
    { id: "escola-1", name: "Escola Aurora" },
    {
      id: "escola-2",
      name: "Escola Lago",
      institutionTimeGoing: "07:40:00",
      institutionTimeFinish: "12:35:00",
    },
  ],
  boardPoints: [
    {
      id: "vinculo-1",
      boardPointId: "ponto-1",
      name: "Praça",
      boardTimeGoing: "07:20:00",
      boardTimeFinish: "13:15:00",
    },
  ],
  vehicles: [{ id: "veiculo-1", plate: "ABC1D23" }],
};
const route = {
  ...request,
  id: "abcd-rota",
  code: "R-ABCD",
  institutions: [
    {
      id: "escola-1",
      name: "Escola Aurora",
      institutionGoing: "07:10",
      institutionFinish: "12:30",
    },
    {
      id: "escola-2",
      name: "Escola Lago",
      institutionGoing: "07:40",
      institutionFinish: "12:35",
    },
  ],
  boardPoints: [
    {
      boardPointId: "ponto-1",
      name: "Praça",
      boardTimeGoing: "07:20",
      boardTimeFinish: "13:15",
    },
  ],
  vehicles: [{ id: "veiculo-1", label: "ABC1D23" }],
  status: "ACTIVE" as const,
  updatedAtLabel: "Cadastrada",
};

test("mapeia horários, instituições, pontos, veículos e metadados da página de rotas", async () => {
  const page = { number: 0, size: 10, totalElements: 1, totalPages: 1 };
  fetchMock.mockResolvedValueOnce(
    Response.json({ content: [rawRoute], ...page }),
  );

  await expect(listRoutes(0, 10)).resolves.toEqual({ content: [route], page });
  expectRequest("/routes");
});

test("devolve somente as rotas da lista simples e aceita veículos omitidos", async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ content: [{ ...rawRoute, vehicles: undefined }] }),
  );

  await expect(listRoutesSimple()).resolves.toEqual([
    { ...route, vehicles: [] },
  ]);
  expectRequest("/routes");
});

test("cadastra a rota com o corpo recebido e devolve a rota mapeada", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(rawRoute, { status: 201 }));

  await expect(addRoute(request)).resolves.toEqual(route);
  expectRequest("/routes", "POST", request);
});

test("serializa pontos e instituições vazios como nulos ao atualizar a rota", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(rawRoute));

  await expect(updateRoute(route.id, request)).resolves.toEqual(route);
  expectRequest("/routes/abcd-rota", "PUT", {
    ...request,
    boardPoints: null,
    institutions: null,
  });
});

test("preserva a ordem dos vínculos ao atualizar a rota", async () => {
  const updated = {
    ...request,
    boardPoints: [
      {
        boardPointId: "ponto-2",
        boardTimeGoing: "07:10",
        boardTimeFinish: "13:20",
      },
      {
        boardPointId: "ponto-1",
        boardTimeGoing: "07:20",
        boardTimeFinish: "13:15",
      },
    ],
    institutions: [
      {
        institutionId: "escola-1",
        institutionGoing: "07:40",
        institutionFinish: "12:35",
      },
    ],
  };
  fetchMock.mockResolvedValueOnce(Response.json(rawRoute));

  await expect(updateRoute(route.id, updated)).resolves.toEqual(route);
  expectRequest("/routes/abcd-rota", "PUT", updated);
});

test("exclui a rota pelo identificador", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(deleteRoute(route.id)).resolves.toBeUndefined();
  expectRequest("/routes/abcd-rota", "DELETE");
});

test.each([
  ["2026-07-15T14:35:00", "15/07/2026, 14:35", new Date(2026, 6, 15, 14, 35)],
  [undefined, "Gerada recentemente", undefined],
  ["inválida", "Gerada recentemente", undefined],
])(
  "lista análises associadas à rota com data %j",
  async (createdAt, createdAtLabel, date) => {
    fetchMock.mockResolvedValueOnce(
      Response.json([
        {
          id: "analise-1",
          routeId: route.id,
          routeInterpretation: "Ajustar o horário",
          createdAt,
        },
      ]),
    );

    await expect(listRouteAnalyses(route)).resolves.toEqual([
      {
        id: "analise-1",
        route,
        interpretation: "Ajustar o horário",
        createdAtLabel,
        createdAt: date,
      },
    ]);
    expectRequest("/routes/abcd-rota/interpretations");
  },
);

test("pede a geração da análise para a rota escolhida", async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({
      id: "analise-1",
      routeInterpretation: "Rever o itinerário",
    }),
  );

  await expect(generateRouteAnalysis(route)).resolves.toMatchObject({
    id: "analise-1",
    route,
    interpretation: "Rever o itinerário",
  });
  expectRequest("/routes/abcd-rota/interpreter", "POST");
  expect(fetchMock.mock.calls[0][1]?.body).toBeUndefined();
});

test("exclui apenas a análise selecionada da rota", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(
    deleteRouteAnalysis(route.id, "analise-1"),
  ).resolves.toBeUndefined();
  expectRequest("/routes/abcd-rota/interpretations/analise-1", "DELETE");
});

test("informa quando o backend rejeita a geração de análise", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

  await expect(generateRouteAnalysis(route)).rejects.toThrow(
    new Error("Erro ao gerar análise da rota"),
  );
});

test.each([
  ["listagem simples", () => listRoutesSimple(), "Erro ao listar rotas"],
  ["exclusão", () => deleteRoute(route.id), "Erro ao excluir rota"],
  [
    "histórico",
    () => listRouteAnalyses(route),
    "Erro ao listar análises da rota",
  ],
  [
    "exclusão de análise",
    () => deleteRouteAnalysis(route.id, "analise-1"),
    "Erro ao excluir análise da rota",
  ],
] as const)("propaga a falha de %s", async (_operation, request, message) => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(request()).rejects.toThrow(message);
});
