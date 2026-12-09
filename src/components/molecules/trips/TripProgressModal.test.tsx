// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { fetchTripDetails } from "@/service/TripService";
import { deferred } from "@/test/deferred.test-support";
import { tripFixture as trip } from "@/test/trip.test-support";
import type { TripEntity } from "../../../types/entites/TripEntity";
import { Progress } from "../../../types/enums/Progress";
import TripProgressModal, {
  buildOpenStreetMapHtml,
  hasValidCoordinates,
} from "./TripProgressModal";

vi.mock("@/service/TripService", () => ({ fetchTripDetails: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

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

test("substitui o resumo por detalhes e exibe o trajeto, horários e pontos", async () => {
  const pending = deferred<TripEntity>();
  vi.mocked(fetchTripDetails).mockReturnValueOnce(pending.promise);
  render(<TripProgressModal trip={trip} onClose={vi.fn()} onStart={vi.fn()} />);

  expect(fetchTripDetails).toHaveBeenCalledExactlyOnceWith("viagem-1");
  expect(screen.getByText("Carregando...")).toBeTruthy();
  expect(screen.getByText("Aguardando localização")).toBeTruthy();

  await act(async () =>
    pending.resolve({
      ...trip,
      latitude: -6.7,
      longitude: -38.5,
      distanceTravelEstimated: 12.5,
      durationEstimated: 1.25,
      wayPointSequence: "Praça → Escola",
      route: {
        ...trip.route,
        boardPoints: [
          { id: "p1", name: "Praça", latitude: -6.8, longitude: -38.6 },
        ],
      },
    }),
  );

  expect(screen.queryByText("Carregando...")).toBeNull();
  expect(screen.getByText("12.50 km")).toBeTruthy();
  expect(screen.getByText("1.25 h")).toBeTruthy();
  expect(screen.getByText("Praça → Escola")).toBeTruthy();
  expect(screen.getByText("-6.8000, -38.6000")).toBeTruthy();
  expect(screen.getByText("07:10 - 08:00")).toBeTruthy();
  expect(screen.getByText("12/24")).toBeTruthy();
  expect(
    screen.getByTitle("Mapa da viagem V-0001").getAttribute("srcdoc"),
  ).toContain("setView([-6.7, -38.5], 15)");
  expect(screen.queryByRole("button", { name: "Iniciar viagem" })).toBeNull();
});

test("mantém o resumo após falha no detalhe e bloqueia novo início enquanto aguarda", async () => {
  vi.mocked(fetchTripDetails).mockRejectedValueOnce(new Error("Indisponível"));
  const pending = deferred<void>();
  const onStart = vi.fn(() => pending.promise);
  const onClose = vi.fn();
  render(
    <TripProgressModal
      trip={{ ...trip, actualStatus: Progress.NOT_STARTED }}
      onClose={onClose}
      onStart={onStart}
    />,
  );

  expect(await screen.findByText("Distância indisponível")).toBeTruthy();
  expect(screen.getByText("Viagem da manhã")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Expandir mapa" }));
  const [start] = screen.getAllByRole<HTMLButtonElement>("button", {
    name: "Iniciar viagem",
  });
  fireEvent.click(start);
  const pendingButtons = screen.getAllByRole<HTMLButtonElement>("button", {
    name: "Iniciando...",
  });
  expect(pendingButtons).toHaveLength(2);
  for (const button of pendingButtons) {
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
  }
  expect(onStart).toHaveBeenCalledTimes(1);

  await act(async () => pending.resolve());
  fireEvent.keyDown(window, { key: "Escape" });
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Iniciar viagem" })
      .disabled,
  ).toBe(false);
  expect(screen.getByRole("button", { name: "Expandir mapa" })).toBeTruthy();
  fireEvent.click(
    screen.getAllByRole("button", { name: "Fechar progresso" })[0],
  );
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("exibe o histórico com os atrasos e sinaliza pontos ignorados", async () => {
  vi.mocked(fetchTripDetails).mockResolvedValue({
    ...trip,
    tripStatus: [
      {
        id: "1",
        progress: Progress.NOT_STARTED,
        delay: "LATE",
        description: "Saída atrasada",
        createdAt: new Date("invalid"),
      },
      {
        id: "2",
        progress: Progress.NOT_STARTED,
        delay: "EARLY",
        description: "Embarque antecipado",
        createdAt: new Date(2026, 0, 1, 7, 10),
      },
      {
        id: "3",
        progress: Progress.NOT_STARTED,
        delay: "PUNCTUAL",
        description: "Chegada prevista",
        createdAt: new Date(2026, 0, 1, 8, 0),
      },
    ],
    ignoredBoardPoints: [
      { id: "p2", name: "Terminal", latitude: -6.8, longitude: -38.6 },
    ],
  });
  render(<TripProgressModal trip={trip} onClose={vi.fn()} onStart={vi.fn()} />);
  expect(await screen.findByText("Saída atrasada")).toBeTruthy();
  expect(screen.getByText(/Horário indisponível/)).toBeTruthy();
  expect(screen.getByText("Atrasado")).toBeTruthy();
  expect(screen.getByText("Adiantado")).toBeTruthy();
  expect(screen.getByText("Pontual")).toBeTruthy();
  expect(screen.getByText(/07:10$/)).toBeTruthy();
  expect(screen.getByText("Pontos ignorados nesta viagem")).toBeTruthy();
});
