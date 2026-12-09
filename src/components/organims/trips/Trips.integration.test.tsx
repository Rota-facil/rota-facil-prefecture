// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import {
  integrationHttp,
  routeResponse,
} from "@/test/integration-http.test-support";
import Trips from "./Trips";

vi.mock("@/config/env", () => ({
  env: { WEB_BASE_URL: "https://api.example.test" },
}));

const http = integrationHttp();
afterEach(cleanup);

test.each([false, true])(
  "cria a viagem e recarrega a tabela (falha inicial: %s)",
  async (firstAttemptFails) => {
    const route = routeResponse("Linha Centro", "rota-1");
    const journey = {
      id: "viagem-1",
      name: "Viagem da manhã",
      students: 0,
      latitude: 0,
      longitude: 0,
      createdAt: "2026-07-15T09:00:00Z",
      actualStatus: "NOT_STARTED",
      route,
      tripStatus: [],
      vehicle: {
        ...route.vehicles[0],
        prefectureId: "prefeitura-1",
        capacity: 24,
      },
    };
    let created = false;
    let fail = firstAttemptFails;
    http.respond("GET", "/routes", () => Response.json({ content: [route] }));
    http.respond("GET", "/trips/today", () =>
      Response.json({
        content: created ? [journey] : [],
        number: 0,
        size: 5,
        totalElements: Number(created),
        totalPages: 1,
      }),
    );
    http.respond("GET", "/journey/metrics", () =>
      Response.json({ tripsWaiting: Number(created) }),
    );
    http.respond("POST", "/trips", () => {
      if (fail) {
        fail = false;
        return Response.json(
          { message: "Servidor indisponível para criar a viagem" },
          { status: 503 },
        );
      }
      created = true;
      return new Response(null, { status: 201 });
    });

    render(
      <>
        <Trips />
        <Toaster />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Nova viagem" }));
    await screen.findByRole("option", { name: route.name });
    fireEvent.change(screen.getByRole("combobox", { name: "Rota" }), {
      target: { value: route.id },
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: "Veículo associado" }),
      { target: { value: "veiculo-1" } },
    );
    const name = screen.getByPlaceholderText("Ex.: Viagem Centro - manhã");
    fireEvent.change(name, { target: { value: `  ${journey.name}  ` } });
    fireEvent.click(screen.getByRole("button", { name: "Criar viagem" }));

    if (firstAttemptFails) {
      expect(
        await screen.findByText("Servidor indisponível para criar a viagem"),
      ).toBeTruthy();
      expect(
        screen.getByPlaceholderText<HTMLInputElement>(
          "Ex.: Viagem Centro - manhã",
        ).value,
      ).toBe(`  ${journey.name}  `);
      expect(http.requests("GET", "/trips/today")).toHaveLength(1);
      const retry = await screen.findByRole<HTMLButtonElement>("button", {
        name: "Criar viagem",
      });
      expect(retry.disabled).toBe(false);
      fireEvent.click(retry);
    }

    expect(
      await within(screen.getByRole("table")).findByRole("row", {
        name: /Viagem da manhã.*ABC1D23.*Aguardando/,
      }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole("combobox", { name: "Rota" })).toBeNull(),
    );
    expect(http.requests("GET", "/trips/today")).toHaveLength(2);
    expect(http.requests("GET", "/journey/metrics")).toHaveLength(2);
    const requests = http.requests("POST", "/trips");
    expect(requests).toHaveLength(firstAttemptFails ? 2 : 1);
    for (const request of requests) {
      expect(request.headers.get("Content-Type")).toBe("application/json");
      expect(request.headers.get("Authorization")).toBe(
        "Bearer token-integracao",
      );
      expect(await request.json()).toEqual({
        routeId: route.id,
        vehicleId: "veiculo-1",
        name: journey.name,
      });
    }
  },
);
