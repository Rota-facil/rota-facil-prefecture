import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { handleHttpError } from "./HttpErrorService";

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

const fallbackMessage = "Não foi possível cadastrar o motorista";

async function expectReportedError(response: Response, message: string) {
  await expect(handleHttpError(response, fallbackMessage)).rejects.toThrow(
    new Error(message),
  );
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(message);
}

describe("handleHttpError", () => {
  afterEach(() => {
    vi.mocked(toast.error).mockClear();
  });

  const messageFields = {
    message: "  Cadastro recusado  ",
    detail: "Dados cadastrais inválidos",
    errors: "Verifique os campos",
    error: "Falha na validação",
    title: "Solicitação inválida",
  };

  test.each([
    ["message", messageFields, "Cadastro recusado"],
    ["detail", { ...messageFields, message: "  " }, messageFields.detail],
    [
      "errors",
      { ...messageFields, message: null, detail: [] },
      messageFields.errors,
    ],
    [
      "error",
      { ...messageFields, message: null, detail: null, errors: {} },
      messageFields.error,
    ],
    ["title", { title: messageFields.title }, messageFields.title],
  ])(
    "usa %s como primeiro campo com mensagem válida",
    async (_field, body, message) => {
      await expectReportedError(Response.json(body, { status: 400 }), message);
    },
  );

  test("combina mensagens de uma lista e ignora itens sem texto", async () => {
    const response = Response.json(
      { errors: ["  Nome obrigatório  ", "", null, 42, "CPF inválido"] },
      { status: 422 },
    );

    await expectReportedError(response, "Nome obrigatório\nCPF inválido");
  });

  test("inclui os nomes dos campos nas mensagens de validação", async () => {
    const response = Response.json(
      {
        errors: {
          name: "  Nome obrigatório  ",
          cpf: ["CPF inválido", "CPF já cadastrado"],
          email: [" ", false],
        },
      },
      { status: 422 },
    );

    await expectReportedError(
      response,
      "name: Nome obrigatório\ncpf: CPF inválido\nCPF já cadastrado",
    );
  });

  test("remove espaços nas extremidades de uma resposta em texto simples", async () => {
    const response = new Response("  Serviço indisponível\n", { status: 503 });

    await expectReportedError(response, "Serviço indisponível");
  });

  test.each([
    ["JSON malformado", "{", "application/json"],
    ["JSON sem mensagem aproveitável", '{"message":false}', "application/json"],
    ["corpo vazio", "", "text/plain"],
    ["corpo com apenas espaços", "  \n", "text/plain"],
  ])(
    "usa a mensagem alternativa quando recebe %s",
    async (_label, body, contentType) => {
      const response = new Response(body, {
        status: 500,
        headers: { "Content-Type": contentType },
      });

      await expectReportedError(response, fallbackMessage);
    },
  );

  test.each(["application/json", "text/plain"])(
    "usa a mensagem alternativa se o corpo %s já foi consumido",
    async (contentType) => {
      const response = new Response('{"message":"Cadastro recusado"}', {
        status: 400,
        headers: { "Content-Type": contentType },
      });
      await response.text();

      await expectReportedError(response, fallbackMessage);
    },
  );
});
