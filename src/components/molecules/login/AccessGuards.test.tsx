import { usePathname } from "next/navigation";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { AuthContext } from "../../../context/auth/AuthContext";
import { UserContext } from "../../../context/UserContext";
import AuthGuard from "./AuthGuard";
import RoleAccessGuard from "./RoleAccessGuard";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(),
  useRouter: () => ({ replace: vi.fn() }),
}));

afterEach(() => {
  vi.mocked(usePathname).mockReset();
});

test.each([
  [true, false, true],
  [false, true, false],
  [false, false, false],
])(
  "controla a exibição do conteúdo com sessão %s e carregamento %s",
  (authenticated, loading, visible) => {
    const html = renderToStaticMarkup(
      <AuthContext.Provider
        value={{ authenticated, loading, login: vi.fn(), logout: vi.fn() }}
      >
        <AuthGuard>
          <main>Área restrita</main>
        </AuthGuard>
      </AuthContext.Provider>,
    );

    expect(html.includes("<main>Área restrita</main>")).toBe(visible);
  },
);

test.each([
  ["/superuser/prefeitura-1", false, true],
  ["/superuser-exemplo", false, false],
  ["/profile", false, true],
  ["/profile/editar", false, true],
  ["/profile-exemplo", false, false],
  ["/home", false, false],
  ["/profile", true, false],
])(
  "controla a exibição para superusuário em %s com carregamento %s",
  (path, loading, visible) => {
    vi.mocked(usePathname).mockReturnValue(path);
    const html = renderToStaticMarkup(
      <UserContext.Provider
        value={{
          loading,
          error: null,
          user: {
            id: "usuario-1",
            name: "Ana Silva",
            email: "ana@example.test",
            cpf: "123.456.789-00",
            role: "SUPERUSER",
            prefecture: { id: "prefeitura-1", name: "Aurora" },
          },
        }}
      >
        <RoleAccessGuard>
          <main>Área restrita</main>
        </RoleAccessGuard>
      </UserContext.Provider>,
    );

    expect(html.includes("<main>Área restrita</main>")).toBe(visible);
  },
);
