// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { afterEach, expect, test, vi } from "vitest";
import { AuthContext } from "@/context/auth/AuthContext";
import { UserContext } from "@/context/UserContext";
import type { UserEntity } from "@/types/entites/UserEntity";
import AuthGuard from "./AuthGuard";
import RoleAccessGuard from "./RoleAccessGuard";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));
vi.mock("next/navigation", () => ({
  usePathname: vi.fn(),
  useRouter: () => router,
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

test("aguarda a sessão inicial e encaminha visitantes ao login", () => {
  function guard(loading: boolean) {
    return (
      <AuthContext.Provider
        value={{
          authenticated: false,
          loading,
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <AuthGuard>Área restrita</AuthGuard>
      </AuthContext.Provider>
    );
  }

  const { rerender } = render(guard(true));
  expect(router.replace).not.toHaveBeenCalled();
  rerender(guard(false));
  expect(router.replace).toHaveBeenCalledExactlyOnceWith("/login");
});

test.each([
  { role: "SUPERUSER", path: "/home", target: "/superuser" },
  { role: "SUPERUSER", path: "/superuser-exemplo", target: "/superuser" },
  { role: "ADMIN", path: "/prefecture-applications/123", target: "/home" },
  { role: "ADMIN", path: "/superuser-exemplo", target: null },
  { role: "SUPERUSER", path: "/profile/editar", target: null },
  { role: "ADMIN", path: "/profile", target: null },
] as const)(
  "aplica o redirecionamento de $role em $path",
  ({ role, path, target }) => {
    vi.mocked(usePathname).mockReturnValue(path);
    const user: UserEntity = {
      id: "usuario-1",
      name: "Ana Silva",
      email: "ana@example.test",
      cpf: "000.000.000-00",
      prefecture: { id: "prefeitura-1", name: "Aurora" },
      role,
    };
    render(
      <UserContext.Provider value={{ loading: false, error: null, user }}>
        <RoleAccessGuard>Área restrita</RoleAccessGuard>
      </UserContext.Provider>,
    );

    if (target) expect(router.replace).toHaveBeenCalledExactlyOnceWith(target);
    else expect(router.replace).not.toHaveBeenCalled();
  },
);
