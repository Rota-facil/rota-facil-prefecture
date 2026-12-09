// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { AuthProvider } from "@/context/auth/AuthContext";
import { UserProvider } from "@/context/UserContext";
import { getCurrentUser } from "@/service/UserService";
import type { UserEntity } from "@/types/entites/UserEntity";
import { useAuth } from "./auth/UseAuth";
import { useCurrentUser } from "./UseCurrentUser";

vi.mock("@/service/UserService", () => ({ getCurrentUser: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
});

test.each([true, false])(
  "restaura a sessão inicial com token presente = %s",
  (hasToken) => {
    if (hasToken) localStorage.setItem("access_token", "token-de-teste");

    const { result } = renderHook(useAuth, { wrapper: AuthProvider });
    expect(result.current).toMatchObject({
      authenticated: hasToken,
      loading: false,
    });
  },
);

test("login e logout sincronizam o estado com o armazenamento", () => {
  const { result } = renderHook(useAuth, { wrapper: AuthProvider });

  act(() => result.current.login("token-de-teste"));
  expect(result.current.authenticated).toBe(true);
  expect(localStorage.getItem("access_token")).toBe("token-de-teste");

  act(() => result.current.logout());
  expect(result.current.authenticated).toBe(false);
  expect(localStorage.getItem("access_token")).toBeNull();
});

const user: UserEntity = {
  id: "usuario-1",
  name: "Pessoa de Teste",
  email: "usuario@example.test",
  cpf: "000.000.000-00",
  prefecture: { id: "prefeitura-1", name: "Aurora" },
};

test("carrega o usuário atual após montar o provider", async () => {
  vi.mocked(getCurrentUser).mockResolvedValueOnce(user);
  const { result } = renderHook(useCurrentUser, { wrapper: UserProvider });
  expect(result.current.loading).toBe(true);
  await waitFor(() =>
    expect(result.current).toEqual({ user, loading: false, error: null }),
  );
});

test("expõe o erro de consulta e encerra o carregamento", async () => {
  const error = new Error("Sessão expirada");
  vi.mocked(getCurrentUser).mockRejectedValueOnce(error);
  const { result } = renderHook(useCurrentUser, { wrapper: UserProvider });
  await waitFor(() =>
    expect(result.current).toEqual({ user: null, loading: false, error }),
  );
});
