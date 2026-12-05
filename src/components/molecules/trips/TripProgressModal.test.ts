import { expect, test } from "vitest";
import type { TripEntity } from "../../../types/entites/TripEntity";
import { Progress } from "../../../types/enums/Progress";
import {
  buildOpenStreetMapHtml,
  hasValidCoordinates,
} from "./TripProgressModal";

const trip: TripEntity = {
  id: "viagem-1",
  code: "V-0001",
  name: "Viagem da manhã",
  prefectureId: "prefeitura-1",
  actualStatus: Progress.STARTED,
  students: 12,
  expectedStudents: 24,
  latitude: 0,
  longitude: 0,
  createdAt: new Date("2026-07-15T09:00:00Z"),
  startedAtLabel: "15/07/2026",
  tripStatus: [],
  vehicle: {
    id: "veiculo-1",
    prefectureId: "prefeitura-1",
    plate: "ABC1D23",
    capacity: 24,
    createdAt: new Date("2026-07-01T09:00:00Z"),
  },
  route: {
    id: "rota-1",
    code: "R-0001",
    name: "Linha da Escola",
    shift: "MORNING",
    going: "07:10",
    return_: "12:30",
    goingFinish: "08:00",
    returnFinish: "13:20",
    boardPoints: [],
    institutions: [],
  },
};

test.each([
  [0, 0, false],
  [0, -38.55, true],
  [-6.78, 0, true],
  [-6.78, -38.55, true],
])(
  "indica se o par (%s, %s) representa a posição do veículo",
  (latitude, longitude, expected) => {
    expect(hasValidCoordinates(latitude, longitude)).toBe(expected);
  },
);

test("gera um mapa vazio com centro padrão quando não há coordenadas nem pontos", () => {
  const html = buildOpenStreetMapHtml(trip);

  expect(html).toContain("const markers = [];");
  expect(html).toContain("setView([-14.235, -51.9253], 15)");
});

test("inclui os marcadores da viagem e centraliza na posição do veículo", () => {
  const html = buildOpenStreetMapHtml({
    ...trip,
    latitude: -6.7,
    longitude: -38.5,
    route: {
      ...trip.route,
      boardPoints: [
        { id: "ponto-1", name: "Praça", latitude: -6.8, longitude: -38.6 },
      ],
      institutions: [
        {
          id: "escola-1",
          name: "Escola Aurora",
          latitude: -6.9,
          longitude: -38.7,
        },
      ],
    },
  });

  const serializedMarkers = html.match(/const markers = (.+);/)?.[1];
  expect(JSON.parse(serializedMarkers ?? "null")).toEqual([
    {
      type: "vehicle",
      label: "Veículo",
      name: "ABC1D23",
      latitude: -6.7,
      longitude: -38.5,
    },
    {
      type: "boarding",
      label: "Ponto de embarque",
      name: "Praça",
      latitude: -6.8,
      longitude: -38.6,
    },
    {
      type: "institution",
      label: "Instituição",
      name: "Escola Aurora",
      latitude: -6.9,
      longitude: -38.7,
    },
  ]);
  expect(html).toContain("setView([-6.7, -38.5], 15)");
});

test("centraliza no primeiro ponto quando a localização do veículo está ausente", () => {
  const html = buildOpenStreetMapHtml({
    ...trip,
    route: {
      ...trip.route,
      boardPoints: [
        { id: "ponto-1", name: "Praça", latitude: -6.8, longitude: -38.6 },
      ],
    },
  });

  expect(html).not.toContain('"type":"vehicle"');
  expect(html).toContain("setView([-6.8, -38.6], 15)");
});
