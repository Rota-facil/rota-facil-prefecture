// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { Badge } from "./badge";
import * as card from "./card";
import { Toaster } from "./sonner";
import * as table from "./table";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("estrutura uma tabela com legenda, cabeçalhos, status e total", () => {
  render(
    <table.Table>
      <table.TableCaption>Rotas desta semana</table.TableCaption>
      <table.TableHeader>
        <table.TableRow>
          <table.TableHead scope="col">Rota</table.TableHead>
          <table.TableHead scope="col">Situação</table.TableHead>
        </table.TableRow>
      </table.TableHeader>
      <table.TableBody>
        <table.TableRow>
          <table.TableHead scope="row">Linha Norte</table.TableHead>
          <table.TableCell>
            <Badge variant="outline" render={<a href="/routes/norte">Ativa</a>}>
              Ativa
            </Badge>
          </table.TableCell>
        </table.TableRow>
      </table.TableBody>
      <table.TableFooter>
        <table.TableRow>
          <table.TableCell colSpan={2}>1 rota</table.TableCell>
        </table.TableRow>
      </table.TableFooter>
    </table.Table>,
  );
  const routes = within(
    screen.getByRole("table", { name: "Rotas desta semana" }),
  );
  expect(
    routes.getAllByRole("columnheader").map((cell) => cell.textContent),
  ).toEqual(["Rota", "Situação"]);
  expect(routes.getByRole("rowheader", { name: "Linha Norte" })).toBeTruthy();
  expect(routes.getByRole("link", { name: "Ativa" }).getAttribute("href")).toBe(
    "/routes/norte",
  );
  expect(
    routes.getByRole("cell", { name: "1 rota" }).getAttribute("colspan"),
  ).toBe("2");
});

test("anuncia um toast de erro e permite dispensá-lo", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
  render(<Toaster closeButton />);
  act(() => {
    toast.error("Falha ao atualizar rota");
  });
  const message = await screen.findByText("Falha ao atualizar rota");
  const notification = message.closest("li");
  expect(notification?.getAttribute("data-type")).toBe("error");
  if (!notification) throw new Error("Toast fora da lista de notificações");
  fireEvent.click(
    within(notification).getByRole("button", { name: "Close toast" }),
  );
  expect(notification.getAttribute("data-removed")).toBe("true");
});

test("compõe um cartão compacto com ação contextual e informação no rodapé", () => {
  const onRefresh = vi.fn();
  render(
    <section aria-labelledby="detalhes-rota">
      <card.Card size="sm" data-testid="cartao-rota">
        <card.CardHeader>
          <card.CardTitle id="detalhes-rota">Detalhes da rota</card.CardTitle>
          <card.CardAction>
            <button type="button" onClick={onRefresh}>
              Atualizar
            </button>
          </card.CardAction>
          <card.CardDescription>Acompanhamento da frota</card.CardDescription>
        </card.CardHeader>
        <card.CardContent>Linha Norte</card.CardContent>
        <card.CardFooter>Dados de hoje</card.CardFooter>
      </card.Card>
    </section>,
  );
  const region = screen.getByRole("region", { name: "Detalhes da rota" });
  const content = within(region);
  expect(content.getByTestId("cartao-rota").getAttribute("data-size")).toBe(
    "sm",
  );
  expect(content.getByText("Linha Norte")).toBeTruthy();
  expect(content.getByText("Dados de hoje")).toBeTruthy();
  fireEvent.click(content.getByRole("button", { name: "Atualizar" }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});
