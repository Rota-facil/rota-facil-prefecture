// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import AuthGuard from "@/components/molecules/login/AuthGuard";
import RoleAccessGuard from "@/components/molecules/login/RoleAccessGuard";
import { AuthProvider } from "@/context/auth/AuthContext";
import { UserProvider } from "@/context/UserContext";
import { integrationHttp } from "@/test/integration-http.test-support";
import BoardPoints from "./BoardPoints";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/board-points",
}));

vi.mock("@/config/env", () => ({
  env: { WEB_BASE_URL: "https://api.example.test" },
}));

const http = integrationHttp();
afterEach(() => {
  cleanup();
  router.replace.mockClear();
});

test("carrega o perfil real e cadastra um ponto com coordenadas numéricas", async () => {
  const point = {
    id: "ponto-1",
    name: "Praça Central",
    latitude: -6.8,
    longitude: -38.6,
  };
  let created = false;
  http.respond("GET", "/users/me", () =>
    Response.json({ id: "gestor-1", role: "ADMIN" }),
  );
  http.respond("GET", "/places/board-points?page=0&size=6", () =>
    Response.json({
      content: created ? [point] : [],
      page: {
        number: 0,
        size: 6,
        totalPages: 1,
        totalElements: Number(created),
      },
    }),
  );
  http.respond("GET", "/files/board-points/ponto-1/photos", () =>
    Response.json([]),
  );
  http.respond("POST", "/places/board-points", () => {
    created = true;
    return Response.json(point, { status: 201 });
  });

  render(
    <AuthProvider>
      <AuthGuard>
        <UserProvider>
          <RoleAccessGuard>
            <BoardPoints />
          </RoleAccessGuard>
        </UserProvider>
      </AuthGuard>
    </AuthProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Novo ponto" }));
  fireEvent.change(screen.getByPlaceholderText("Praça Central"), {
    target: { value: "  Praça Central  " },
  });
  fireEvent.change(screen.getByPlaceholderText("-19.9187"), {
    target: { value: "-6.8" },
  });
  fireEvent.change(screen.getByPlaceholderText("-43.9386"), {
    target: { value: "-38.6" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cadastrar ponto" }));

  expect(await screen.findByRole("heading", { name: point.name })).toBeTruthy();
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Cadastrar ponto" }),
    ).toBeNull(),
  );
  expect(screen.getByText("1 ponto(s) cadastrado(s)")).toBeTruthy();
  expect(http.requests("GET", "/users/me")).toHaveLength(1);
  expect(router.replace).not.toHaveBeenCalled();
  expect(
    http.requests("GET", "/places/board-points?page=0&size=6"),
  ).toHaveLength(2);
  const requests = http.requests("POST", "/places/board-points");
  expect(requests).toHaveLength(1);
  expect(requests[0].headers.get("Content-Type")).toBe("application/json");
  expect(requests[0].headers.get("Authorization")).toBe(
    "Bearer token-integracao",
  );
  expect(await requests[0].json()).toEqual({
    name: point.name,
    latitude: -6.8,
    longitude: -38.6,
  });
});
