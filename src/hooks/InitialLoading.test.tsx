import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { AuthProvider } from "../context/auth/AuthContext";
import { UserProvider } from "../context/UserContext";
import { useAuth } from "./auth/UseAuth";
import { useCurrentUser } from "./UseCurrentUser";
import { UseNotifications } from "./UseNotifications";
import { useRoutes } from "./UseRoutes";
import { useActiveTrips, useTrips } from "./UseTrips";
import { useIsMobile } from "./use-mobile";
import { useMetrics } from "./useMetrics";

function SessionState() {
  const { authenticated, loading } = useAuth();

  return (
    <output>
      {loading && !authenticated ? "Verificando sessão" : "Sessão verificada"}
    </output>
  );
}

function UserState() {
  const { user, loading, error } = useCurrentUser();

  return (
    <output>
      {loading && !user && !error ? "Carregando usuário" : "Consulta concluída"}
    </output>
  );
}

test("o AuthProvider inicia a sessão em verificação antes de consultar o armazenamento", () => {
  expect(
    renderToStaticMarkup(
      <AuthProvider>
        <SessionState />
      </AuthProvider>,
    ),
  ).toBe("<output>Verificando sessão</output>");
});

test("o UserProvider inicia sem dados nem erro enquanto consulta o usuário", () => {
  expect(
    renderToStaticMarkup(
      <UserProvider>
        <UserState />
      </UserProvider>,
    ),
  ).toBe("<output>Carregando usuário</output>");
});

test.each([
  ["rotas", useRoutes],
  ["notificações", UseNotifications],
  ["métricas", useMetrics],
  ["viagens paginadas", useTrips],
  ["viagens ativas", useActiveTrips],
] as const)(
  "inicia a consulta de %s em carregamento e sem erro",
  (_label, useQuery) => {
    function QueryState() {
      const { loading, error } = useQuery();
      return (
        <output>
          {loading && !error ? "Carregando" : "Consulta concluída"}
        </output>
      );
    }

    expect(renderToStaticMarkup(<QueryState />)).toBe(
      "<output>Carregando</output>",
    );
  },
);

test("usa o layout inicial padrão quando ainda não há uma viewport", () => {
  function LayoutState() {
    return <output>{useIsMobile() ? "Móvel" : "Padrão"}</output>;
  }

  expect(renderToStaticMarkup(<LayoutState />)).toBe("<output>Padrão</output>");
});
