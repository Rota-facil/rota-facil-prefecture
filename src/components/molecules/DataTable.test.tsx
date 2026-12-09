import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import DataTable, { type DataTableColumn } from "./DataTable";

const rows = [
  { id: "ana-1", name: "Ana Silva" },
  { id: "leo-2", name: "Leo Costa" },
];
const columns: DataTableColumn<(typeof rows)[number]>[] = [
  { id: "name", header: "Nome", cell: (row) => row.name },
];
const getRowId = (row: (typeof rows)[number]) => row.id;

test("exibe a primeira página com o total de registros disponíveis", () => {
  const html = renderToStaticMarkup(
    <DataTable
      columns={columns}
      data={rows}
      getRowId={getRowId}
      pageSize={1}
    />,
  );

  expect(html).toContain(">Nome</th>");
  expect(html).toContain(">Ana Silva</td>");
  expect(html).not.toContain("Leo Costa");
  expect(html).toContain("Mostrando 1-1 de 2 registro(s)");
  expect(html).toMatch(
    /<button[^>]+disabled=""[^>]+aria-label="Página anterior"/,
  );
});

test("exibe a página recebida quando a paginação é controlada", () => {
  const html = renderToStaticMarkup(
    <DataTable
      columns={columns}
      data={[rows[1]]}
      getRowId={getRowId}
      pageSize={1}
      currentPage={2}
      totalItems={2}
      totalPages={2}
      onPageChange={vi.fn()}
    />,
  );

  expect(html).toContain(">Leo Costa</td>");
  expect(html).toContain("Mostrando 2-2 de 2 registro(s)");
  expect(html).toMatch(
    /<button[^>]+disabled=""[^>]+aria-label="Próxima página"/,
  );
});

test("informa que a consulta está vazia e desabilita ambas as direções", () => {
  const html = renderToStaticMarkup(
    <DataTable
      columns={columns}
      data={[]}
      getRowId={getRowId}
      emptyMessage="Nenhum motorista encontrado."
    />,
  );

  expect(html).toContain(">Nenhum motorista encontrado.</td>");
  expect(html).toContain("Mostrando 0-0 de 0 registro(s)");
  expect(html.match(/<button[^>]+disabled=""/g)).toHaveLength(2);
});
