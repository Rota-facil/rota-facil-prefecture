import { afterEach, expect, test, vi } from "vitest";
import { mockHttp } from "../test/http.test-support";
import { downloadReport } from "./ReportService";

const { fetchMock, expectRequest } = mockHttp();

afterEach(() => {
  vi.restoreAllMocks();
});

test.each([
  [
    "student-absences",
    'attachment; filename="faltas-julho.pdf"',
    "faltas-julho.pdf",
  ],
  ["cancelled-trips", undefined, "cancelled-trips.pdf"],
] as const)(
  "baixa o relatório %s com o nome esperado e limpa o recurso temporário",
  async (type, disposition, filename) => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:relatorio-ficticio");
    const revokeObjectURL = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
    const createElement = vi.fn().mockReturnValue(link);
    const appendChild = vi.fn();
    vi.stubGlobal("document", { createElement, body: { appendChild } });
    fetchMock.mockResolvedValueOnce(
      new Response("PDF fictício", {
        headers: {
          "Content-Type": "application/pdf",
          ...(disposition ? { "Content-Disposition": disposition } : {}),
        },
      }),
    );

    await expect(
      downloadReport(type, "2026-07-01", "2026-07-31"),
    ).resolves.toBeUndefined();
    expectRequest(
      `/transports/reports/${type}?startDate=2026-07-01&endDate=2026-07-31`,
    );
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    if (!(blob instanceof Blob))
      throw new Error("O download deve usar um Blob");
    expect(blob.type).toBe("application/pdf");
    expect(await blob.text()).toBe("PDF fictício");
    expect(createElement).toHaveBeenCalledExactlyOnceWith("a");
    expect(appendChild).toHaveBeenCalledExactlyOnceWith(link);
    expect(link.href).toBe("blob:relatorio-ficticio");
    expect(link.download).toBe(filename);
    expect(link.click).toHaveBeenCalledTimes(1);
    expect(link.remove).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(link.href);
    expect(link.click.mock.invocationCallOrder[0]).toBeLessThan(
      link.remove.mock.invocationCallOrder[0],
    );
  },
);

test("não inicia download quando o backend recusa a geração do relatório", async () => {
  const createObjectURL = vi.spyOn(URL, "createObjectURL");
  const createElement = vi.fn();
  vi.stubGlobal("document", { createElement });
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

  await expect(
    downloadReport("student-absences", "2026-07-01", "2026-07-31"),
  ).rejects.toThrow(new Error("Erro ao gerar relatório"));
  expect(createObjectURL).not.toHaveBeenCalled();
  expect(createElement).not.toHaveBeenCalled();
});
