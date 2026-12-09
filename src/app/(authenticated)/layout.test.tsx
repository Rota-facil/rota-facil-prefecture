// @vitest-environment jsdom

import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AuthProvider } from "@/context/auth/AuthContext";
import { listMyNotifications } from "@/service/NotificationService";
import { getCurrentUserPhoto } from "@/service/ProfileService";
import { getCurrentUser } from "@/service/UserService";
import AuthenticatedLayout from "./layout";

const { router } = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/routes",
}));
vi.mock("@/service/UserService", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/service/NotificationService", () => ({
  listMyNotifications: vi.fn(),
}));
vi.mock("@/service/ProfileService", () => ({ getCurrentUserPhoto: vi.fn() }));
vi.mock("@/components/organims/RadarCompanion", () => ({
  default: () => <button type="button">Abrir Radar</button>,
}));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => new EventTarget());
  vi.stubGlobal("innerWidth", 1024);
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "admin",
    name: "Pessoa Gestora",
    cpf: "000.000.000-00",
    email: "admin@example.test",
    role: "ADMIN",
    prefecture: { id: "cidade", name: "Aurora" },
  });
  vi.mocked(getCurrentUserPhoto).mockResolvedValue(null);
  vi.mocked(listMyNotifications).mockResolvedValue({
    content: [],
    page: { size: 4, number: 0, totalPages: 0, totalElements: 0 },
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function renderLayout() {
  render(
    <AuthProvider>
      <AuthenticatedLayout>
        <h1>Conteúdo da rota</h1>
      </AuthenticatedLayout>
    </AuthProvider>,
  );
}

test("carrega o perfil antes de exibir a rota dentro do painel", async () => {
  localStorage.setItem("access_token", "sessao-ficticia");
  renderLayout();
  expect(
    screen.queryByRole("heading", { name: "Conteúdo da rota" }),
  ).toBeNull();
  const main = within(await screen.findByRole("main"));
  expect(
    await main.findByRole("heading", { name: "Conteúdo da rota" }),
  ).toBeTruthy();
  expect(main.getByRole("button", { name: "Toggle Sidebar" })).toBeTruthy();
  expect(main.getByRole("button", { name: "Abrir notificações" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Rotas" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Abrir Radar" })).toBeTruthy();
  expect(getCurrentUser).toHaveBeenCalledTimes(1);
  expect(router.replace).not.toHaveBeenCalled();
});

test("redireciona sem montar a tela, as notificações ou a consulta de perfil quando não há sessão", async () => {
  renderLayout();
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/login"),
  );
  expect(screen.queryByRole("main")).toBeNull();
  expect(screen.queryByRole("button", { name: "Abrir Radar" })).toBeNull();
  expect(getCurrentUser).not.toHaveBeenCalled();
  expect(listMyNotifications).not.toHaveBeenCalled();
});
