import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import BoardPointForm from "./BoardPointForm";

test("apresenta o cadastro de ponto com campos vazios e obrigatórios", () => {
  const html = renderToStaticMarkup(
    <BoardPointForm onSubmit={vi.fn()} onCancel={vi.fn()} />,
  );

  expect(html).toContain(">Cadastrar ponto</button>");
  expect(
    html.match(/<input(?=[^>]*required="")(?=[^>]*value="")[^>]*>/g),
  ).toHaveLength(3);
});

test("apresenta os dados iniciais de edição, inclusive coordenada zero", () => {
  const html = renderToStaticMarkup(
    <BoardPointForm
      initialBoardPoint={{
        id: "ponto-1",
        name: "Praça do Lago",
        latitude: 0,
        longitude: -38.55,
        routeCount: 0,
        createdAtLabel: "Cadastrado",
      }}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
    />,
  );

  expect(html).toContain(">Salvar alterações</button>");
  expect(html).toMatch(/<input[^>]*value="Praça do Lago"/);
  expect(html).toMatch(/<input(?=[^>]*type="number")[^>]*value="0"/);
  expect(html).toMatch(/<input(?=[^>]*type="number")[^>]*value="-38\.55"/);
});
