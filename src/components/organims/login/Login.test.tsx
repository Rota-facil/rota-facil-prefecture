// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Oauth2CallBack from "@/components/oath2/Oauth2CallBack";
import { AuthProvider } from "@/context/auth/AuthContext";
import { useAuth } from "@/hooks/auth/UseAuth";
import { login } from "@/service/auth/loginService";
import Login from "./Login";

const { router, query } = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  query: { get: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => query,
}));
vi.mock("@/service/auth/loginService", () => ({ login: vi.fn() }));
vi.mock("../../../../public/Logo Rota-Facil.png", () => ({
  default: { src: "/logo.png", width: 100, height: 100 },
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear();
});

function SessionStatus() {
  const { authenticated } = useAuth();
  return <output>{authenticated ? "Autenticado" : "Sem sessão"}</output>;
}

test("exibe erro de credenciais e estabelece a sessão ao tentar novamente", async () => {
  vi.mocked(login)
    .mockRejectedValueOnce(new Error("Inválido"))
    .mockResolvedValueOnce({ accessToken: "token-de-teste" });
  render(
    <AuthProvider>
      <Login />
      <SessionStatus />
    </AuthProvider>,
  );
  const email = screen.getByPlaceholderText("Email");
  const password = screen.getByPlaceholderText("Senha");
  const submit = screen.getByRole("button", { name: "Entrar" });
  fireEvent.change(email, { target: { value: "ana@example.test" } });
  fireEvent.change(password, { target: { value: "inválida" } });
  fireEvent.click(submit);

  expect(await screen.findByText("Email ou senha incorretos")).toBeTruthy();
  expect(login).toHaveBeenNthCalledWith(1, {
    email: "ana@example.test",
    password: "inválida",
  });
  expect(screen.getByRole("status").textContent).toBe("Sem sessão");
  expect(localStorage.getItem("access_token")).toBeNull();
  expect(router.push).not.toHaveBeenCalled();

  fireEvent.change(password, { target: { value: "senha-de-teste" } });
  fireEvent.click(submit);
  await waitFor(() =>
    expect(router.push).toHaveBeenCalledExactlyOnceWith("/home"),
  );
  expect(login).toHaveBeenNthCalledWith(2, {
    email: "ana@example.test",
    password: "senha-de-teste",
  });
  expect(login).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("status").textContent).toBe("Autenticado");
  expect(localStorage.getItem("access_token")).toBe("token-de-teste");
  expect(screen.queryByText("Email ou senha incorretos")).toBeNull();
});

test.each([
  { token: null, destination: "/login" },
  { token: "token-oauth", destination: "/home" },
])("encaminha o retorno OAuth para $destination", ({ token, destination }) => {
  query.get.mockReturnValue(token);
  render(
    <AuthProvider>
      <Oauth2CallBack />
      <SessionStatus />
    </AuthProvider>,
  );
  expect(query.get.mock.calls).toEqual([["token"], ["token"]]);
  expect(localStorage.getItem("access_token")).toBe(token);
  expect(screen.getByRole("status").textContent).toBe(
    token ? "Autenticado" : "Sem sessão",
  );
  expect(router.replace.mock.calls).toEqual([[destination], [destination]]);
});
