// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AuthProvider } from "@/context/auth/AuthContext";
import { UserContext } from "@/context/UserContext";
import { getCurrentUserPhoto } from "@/service/ProfileService";
import type { UserEntity } from "@/types/entites/UserEntity";
import { AppSidebar } from "./AppSideBar";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/trips",
  useRouter: () => ({ push }),
}));
vi.mock("@/service/ProfileService", () => ({ getCurrentUserPhoto: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => new EventTarget());
  vi.stubGlobal("innerWidth", 1024);
});

afterEach(() => {
  cleanup();
  // biome-ignore lint/suspicious/noDocumentCookie: Reset the cookie written by SidebarProvider.
  document.cookie = "sidebar_state=; path=/; max-age=0";
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function renderSidebar(role: UserEntity["role"]) {
  render(
    <AuthProvider>
      <UserContext.Provider
        value={{
          loading: false,
          error: null,
          user: {
            id: "usuario-1",
            name: "Ana Silva",
            role,
            email: "ana@example.test",
            cpf: "000.000.000-00",
            prefecture: { id: "prefeitura-1", name: "Aurora" },
          },
        }}
      >
        <SidebarProvider>
          <AppSidebar />
          <SidebarTrigger />
        </SidebarProvider>
      </UserContext.Provider>
    </AuthProvider>,
  );
}

test("oferece ao administrador as rotas operacionais e indica a página atual", async () => {
  vi.mocked(getCurrentUserPhoto).mockResolvedValueOnce(
    "https://example.test/ana.png",
  );
  renderSidebar("ADMIN");
  const trips = screen.getByRole("button", { name: "Viagens" });
  expect(trips.hasAttribute("data-active")).toBe(true);
  expect(screen.getByRole("button", { name: "Auditoria" })).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Solicitações de adesão" }),
  ).toBeNull();
  await waitFor(() =>
    expect(
      screen
        .getByRole("link", { name: "Abrir meu perfil" })
        .firstElementChild?.getAttribute("style"),
    ).toContain("ana.png"),
  );
  fireEvent.click(trips);
  expect(push).toHaveBeenCalledExactlyOnceWith("/trips");

  fireEvent.keyDown(window, { key: "b", ctrlKey: true });
  expect(screen.queryByText("Aurora")).toBeNull();
  expect(document.cookie).toContain("sidebar_state=false");
  fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
  expect(screen.getByText("Aurora")).toBeTruthy();
  expect(document.cookie).toContain("sidebar_state=true");
});

test("oferece ao superusuário somente a navegação de gestão e mantém acesso ao perfil", async () => {
  vi.mocked(getCurrentUserPhoto).mockRejectedValueOnce(
    new Error("Foto indisponível"),
  );
  renderSidebar("SUPERUSER");
  const profile = screen.getByRole("link", { name: "Abrir meu perfil" });
  expect(profile.getAttribute("href")).toBe("/profile");
  expect(profile.textContent).toBe("A");
  expect(screen.queryByRole("button", { name: "Viagens" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Motoristas" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Auditoria" }));
  fireEvent.click(screen.getByRole("button", { name: "Solicitações" }));
  expect(push.mock.calls).toEqual([["/audit"], ["/prefecture-applications"]]);
});
