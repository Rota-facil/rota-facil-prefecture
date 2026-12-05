import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import { Progress } from "../types/enums/Progress";
import {
  createTrip,
  deleteTrip,
  listActiveTrips,
  listTrips,
} from "./TripService";

const { fetchMock, expectRequest } = mockHttp();
const point = {
  id: "ponto-1",
  name: "Praça Central",
  latitude: -6.78,
  longitude: -38.55,
};
const createdAt = "2026-07-15T09:00:00";
const driver = { id: "motorista-1", name: "Ana", email: "ana@example.test" };
const rawTrip = {
  id: "abcd-viagem",
  name: "Viagem da manhã",
  students: 12,
  latitude: 0,
  longitude: 0,
  createdAt,
  actualStatus: Progress.STARTED,
  vehicle: {
    id: "veiculo-1",
    plate: "ABC1D23",
    capacity: 24,
    prefectureId: "prefeitura-1",
    driver,
  },
  route: {
    id: "rota-1",
    name: "Linha da Escola",
    shift: "MORNING",
    going: "07:10:00",
    return_: "12:30:00",
    goingFinish: "08:00:00",
    returnFinish: "13:20:00",
    institutions: [],
    boardPoints: [point],
  },
  tripStatus: [
    {
      id: "status-1",
      progress: Progress.STARTED,
      delay: "00:00",
      description: "Viagem iniciada",
      createdAt,
    },
  ],
};

test("mapeia viagens ativas, incluindo motorista, capacidade, pontos e histórico", async () => {
  fetchMock.mockResolvedValueOnce(Response.json([rawTrip]));

  const trips = await listActiveTrips();

  expect(trips).toHaveLength(1);
  expect(trips[0]).toMatchObject({
    id: rawTrip.id,
    code: "V-ABCD",
    prefectureId: "prefeitura-1",
    actualStatus: Progress.STARTED,
    students: 12,
    expectedStudents: 24,
    vehicle: {
      driver: {
        ...driver,
        cpf: "",
        prefecture: { id: "prefeitura-1", name: "" },
      },
    },
    route: {
      going: "07:10",
      return_: "12:30",
      goingFinish: "08:00",
      returnFinish: "13:20",
      boardPoints: [point],
    },
    createdAt: new Date(createdAt),
    startedAtLabel: "15/07/2026",
    tripStatus: [{ ...rawTrip.tripStatus[0], createdAt: new Date(createdAt) }],
  });
  expectRequest("/trips/today");
  expect(fetchMock.mock.calls[0][1]?.cache).toBe("no-store");
});

test("preserva os metadados da página e trata motorista e motivo ausentes", async () => {
  const page = { number: 0, size: 10, totalElements: 1, totalPages: 1 };
  fetchMock.mockResolvedValueOnce(
    Response.json({
      ...page,
      content: [
        {
          ...rawTrip,
          vehicle: { ...rawTrip.vehicle, driver: null },
          reasonOfCancellation: null,
          createdAt: "data inválida",
        },
      ],
    }),
  );

  const result = await listTrips(0, 10);

  expect(result.page).toEqual(page);
  expect(result.content).toHaveLength(1);
  expect(result.content[0]).toMatchObject({
    vehicle: { driver: null },
    reasonOfCancellation: undefined,
    startedAtLabel: "data inválida",
  });
  expectRequest("/trips/today");
});

test("envia os IDs da rota e do veículo selecionados para criar a viagem", async () => {
  const request = {
    routeId: "rota-1",
    vehicleId: "veiculo-1",
    name: "Viagem da manhã",
  };
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 201 }));

  await expect(createTrip(request)).resolves.toBeUndefined();
  expectRequest("/trips", "POST", request);
});

test("exclui a viagem pelo identificador", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(deleteTrip(rawTrip.id)).resolves.toBeUndefined();
  expectRequest("/trips/abcd-viagem", "DELETE");
});

test("informa quando a consulta de viagens ativas falha", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

  await expect(listActiveTrips()).rejects.toThrow(
    new Error("Erro ao listar viagens em andamento"),
  );
});
