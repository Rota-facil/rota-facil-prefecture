// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { askRadar } from "@/service/RadarAgentService";
import { deferred } from "@/test/deferred.test-support";
import RadarCompanion from "./RadarCompanion";

vi.mock("@/service/RadarAgentService", () => ({ askRadar: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const responseKey = "rota-facil:radar:previous-response-id";
const positionKey = "rota-facil:radar:position";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("envia a instrução com os anexos restantes e encadeia a próxima análise", async () => {
  localStorage.setItem(responseKey, "resposta-anterior");
  const pending = deferred<Awaited<ReturnType<typeof askRadar>>>();
  vi.mocked(askRadar)
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ id: "resposta-2", answer: "### Linha Norte" });
  const { container } = render(<RadarCompanion />);
  click("Abrir Radar");
  click("Enviar instrução");
  expect(askRadar).not.toHaveBeenCalled();

  fireEvent.click(screen.getByText("Analisar viagens de hoje"));
  const prompt = screen.getByRole<HTMLTextAreaElement>("textbox");
  expect(prompt.value).toBe("Analise as viagens de hoje.");

  const kept = new File(["linha"], "rotas.txt", { type: "text/plain" });
  const removed = new File(["rascunho"], "rascunho.txt", {
    type: "text/plain",
  });
  const picker =
    container.querySelector<HTMLInputElement>('input[type="file"]');
  if (!picker) throw new Error("Seletor de anexos ausente");
  const openPicker = vi.spyOn(picker, "click");
  click("Anexar arquivo");
  expect(openPicker).toHaveBeenCalledTimes(1);
  fireEvent.change(picker, { target: { files: [kept, removed] } });
  click("Remover rascunho.txt");
  expect(screen.queryByText("rascunho.txt")).toBeNull();

  fireEvent.keyDown(prompt, { key: "Enter", shiftKey: true });
  expect(askRadar).not.toHaveBeenCalled();
  fireEvent.keyDown(prompt, { key: "Enter" });
  expect(askRadar).toHaveBeenCalledExactlyOnceWith(
    "Analise as viagens de hoje.",
    "resposta-anterior",
    [kept],
  );
  expect(prompt.disabled).toBe(true);
  expect(screen.getByText("Consultando os módulos disponíveis.")).toBeTruthy();
  await act(async () =>
    pending.resolve({ id: "resposta-1", answer: "### Viagens por linha" }),
  );
  expect(
    screen.getByRole("heading", { name: "Viagens por linha" }),
  ).toBeTruthy();
  expect(localStorage.getItem(responseKey)).toBe("resposta-1");
  expect(prompt.placeholder).toBe("Continue sua análise...");

  click("Ocultar resultado");
  expect(screen.queryByText("Viagens por linha")).toBeNull();
  click("Mostrar resultado");
  expect(screen.getByText("Viagens por linha")).toBeTruthy();
  fireEvent.change(prompt, { target: { value: "  Detalhe a linha norte  " } });
  click("Enviar instrução");
  expect(await screen.findByText("Linha Norte")).toBeTruthy();
  expect(askRadar).toHaveBeenNthCalledWith(
    2,
    "Detalhe a linha norte",
    "resposta-1",
    [],
  );
});

test("exibe falha e repete a instrução preservando a conversa e a posição", async () => {
  localStorage.setItem(responseKey, "null");
  vi.mocked(askRadar)
    .mockRejectedValueOnce(new Error("Indisponível"))
    .mockResolvedValueOnce({
      id: "recuperada",
      answer: "Consulta recuperada.",
    });
  render(<RadarCompanion />);
  click("Abrir Radar");
  fireEvent.click(screen.getByText("Verificar possíveis atrasos"));
  click("Enviar instrução");
  await screen.findByRole("button", { name: "Tentar novamente" });
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(
    "O Radar não conseguiu concluir a solicitação.",
  );
  expect(askRadar).toHaveBeenCalledExactlyOnceWith(
    "Identifique possíveis atrasos nas viagens.",
    null,
    [],
  );

  click("Mover para a lateral");
  expect(localStorage.getItem(positionKey)).toBe("right");
  click("Recolher Radar");
  click("Abrir Radar");
  expect(
    screen.getByRole("button", { name: "Centralizar Radar" }),
  ).toBeTruthy();
  click("Tentar novamente");
  expect(await screen.findByText("Consulta recuperada.")).toBeTruthy();
  expect(askRadar).toHaveBeenNthCalledWith(
    2,
    "Identifique possíveis atrasos nas viagens.",
    null,
    [],
  );
  expect(localStorage.getItem(responseKey)).toBe("recuperada");
});

test("renderiza a análise com tabela, instruções, trechos de código e link externo", async () => {
  vi.mocked(askRadar).mockResolvedValueOnce({
    id: "resposta-formatada",
    answer: [
      "# Indicadores",
      "## Viagens de hoje",
      "### Recomendações",
      "Consulte a rota `R01` no [painel](https://example.test/rotas).",
      "- Linha Norte\n- Linha Sul",
      "1. Confira os horários",
      "> Dados consolidados às 8h.",
      "| Rota | Embarques |\n| --- | --- |\n| R01 | 16 |",
      "---",
      "```text\nLinha Norte: 16 embarques\n```",
    ].join("\n\n"),
  });
  render(<RadarCompanion />);
  click("Abrir Radar");
  fireEvent.click(screen.getByText("Analisar viagens de hoje"));
  click("Enviar instrução");

  expect(
    await screen.findByRole("heading", { name: "Indicadores" }),
  ).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Viagens de hoje" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Recomendações" })).toBeTruthy();
  expect(screen.getByRole("row", { name: "R01 16" })).toBeTruthy();
  expect(screen.getByText("Linha Norte").closest("ul")).toBeTruthy();
  expect(screen.getByText("Confira os horários").closest("ol")).toBeTruthy();
  expect(
    screen.getByText("Dados consolidados às 8h.").closest("blockquote"),
  ).toBeTruthy();
  expect(
    screen.getByText("Linha Norte: 16 embarques").closest("pre"),
  ).toBeTruthy();
  expect(screen.getByText("R01", { selector: "code" })).toBeTruthy();
  const link = screen.getByRole("link", { name: "painel" });
  expect(link.getAttribute("href")).toBe("https://example.test/rotas");
  expect(link.getAttribute("target")).toBe("_blank");
});
