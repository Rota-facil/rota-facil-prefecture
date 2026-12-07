// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { integrationHttp } from "@/test/integration-http.test-support";
import RadarCompanion from "./RadarCompanion";

vi.mock("@/config/env", () => ({
  env: { WEB_BASE_URL: "https://api.example.test" },
}));

const http = integrationHttp();
afterEach(cleanup);

function readText(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

test("envia multipart, mantém a conversa após erro HTTP e repete a instrução", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const path = "/agents/radar";
  http.respond("POST", path, () => {
    switch (http.requests("POST", path).length) {
      case 1:
        return Response.json({
          id: "resposta-1",
          answer: "### Resumo das viagens",
        });
      case 2:
        return Response.json(
          { message: "Radar indisponível no momento" },
          { status: 503 },
        );
      default:
        return Response.json({
          id: "resposta-2",
          answer: "### Análise recuperada",
        });
    }
  });
  const { container } = render(
    <>
      <RadarCompanion />
      <Toaster />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Abrir Radar" }));
  const upload = container.querySelector('input[type="file"]');
  if (!upload) throw new Error("Seletor de arquivo ausente");
  const kept = new File(["embarques: 16"], "viagens.txt", {
    type: "text/plain",
  });
  const removed = new File(["rascunho"], "rascunho.txt", {
    type: "text/plain",
  });
  fireEvent.change(upload, { target: { files: [kept, removed] } });
  fireEvent.click(screen.getByRole("button", { name: "Remover rascunho.txt" }));

  const prompt = screen.getByRole("textbox");
  const send = screen.getByRole("button", { name: "Enviar instrução" });
  fireEvent.change(prompt, { target: { value: "  Resuma as viagens  " } });
  fireEvent.click(send);
  expect(
    await screen.findByRole("heading", { name: "Resumo das viagens" }),
  ).toBeTruthy();

  // Uma falha com anexo mostra que o retry atual guarda o texto, mas não o arquivo.
  fireEvent.change(upload, { target: { files: [kept] } });
  fireEvent.change(prompt, { target: { value: "Detalhe os embarques" } });
  fireEvent.click(send);
  expect(await screen.findByText("Radar indisponível no momento")).toBeTruthy();
  expect(
    screen.getByText(
      "Não consegui concluir essa análise agora. Tente novamente em instantes.",
    ),
  ).toBeTruthy();
  expect(localStorage.getItem("rota-facil:radar:previous-response-id")).toBe(
    "resposta-1",
  );
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(
    await screen.findByRole("heading", { name: "Análise recuperada" }),
  ).toBeTruthy();
  expect(localStorage.getItem("rota-facil:radar:previous-response-id")).toBe(
    "resposta-2",
  );

  const requests = http.requests("POST", path);
  expect(requests).toHaveLength(3);
  const questions = [];
  const attachments = [];
  for (const request of requests) {
    expect(request.headers.get("Authorization")).toBe(
      "Bearer token-integracao",
    );
    expect(request.headers.has("Content-Type")).toBe(false);
    const multipart = http.multipartBody(request);
    if (!multipart) throw new Error("FormData ausente");
    const question = multipart.get("question");
    if (!question || typeof question === "string")
      throw new Error("JSON multipart ausente");
    expect(question.type).toBe("application/json");
    questions.push(JSON.parse(await readText(question)));
    attachments.push(
      await Promise.all(
        multipart.getAll("files").map(async (file) => {
          if (typeof file === "string")
            throw new Error("Anexo multipart inválido");
          return {
            name: file.name,
            type: file.type,
            text: await readText(file),
          };
        }),
      ),
    );
  }
  expect(questions).toEqual([
    { question: "Resuma as viagens", previous_response_id: null },
    { question: "Detalhe os embarques", previous_response_id: "resposta-1" },
    { question: "Detalhe os embarques", previous_response_id: "resposta-1" },
  ]);
  const attachment = {
    name: "viagens.txt",
    type: "text/plain",
    text: "embarques: 16",
  };
  expect(attachments).toEqual([[attachment], [attachment], []]);
});
