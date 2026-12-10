import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import { askRadar } from "./RadarAgentService";

const { fetchMock, expectRequest, toastError } = mockHttp();
const answer = { id: "resposta-1", answer: "A viagem está em andamento." };

test.each([undefined, null, "null", "", "resposta-anterior"])(
  "envia a pergunta com a referência anterior %j e sem anexos",
  async (previousResponseId) => {
    fetchMock.mockResolvedValueOnce(Response.json(answer));

    await expect(
      askRadar("Onde está o veículo?", previousResponseId),
    ).resolves.toEqual(answer);
    expectRequest("/agents/radar", "POST");
    const options = fetchMock.mock.calls[0][1];
    expect(new Headers(options?.headers).has("Content-Type")).toBe(false);
    expect(options?.body).toBeInstanceOf(FormData);
    const body = options?.body as FormData;
    expect([...body.keys()]).toEqual(["question"]);
    const question = body.get("question") as Blob;
    expect(question.type).toBe("application/json");
    expect(JSON.parse(await question.text())).toEqual({
      question: "Onde está o veículo?",
      previous_response_id:
        previousResponseId === "resposta-anterior" ? previousResponseId : null,
    });
  },
);

test("preserva todos os anexos e sua ordem na requisição autenticada", async () => {
  const files = [
    new File(["relatório fictício"], "relatorio.pdf", {
      type: "application/pdf",
    }),
    new File(["imagem fictícia"], "mapa.png", { type: "image/png" }),
  ];
  fetchMock.mockResolvedValueOnce(Response.json(answer));

  await expect(
    askRadar("Compare os anexos", "resposta-0", files),
  ).resolves.toEqual(answer);
  expectRequest("/agents/radar", "POST");
  const body = fetchMock.mock.calls[0][1]?.body as FormData;
  expect(body.getAll("files")).toEqual(files);
});

test("propaga e apresenta a mensagem do backend quando a pergunta é recusada", async () => {
  const message = "Você não tem permissão para consultar esta prefeitura.";
  fetchMock.mockResolvedValueOnce(Response.json({ message }, { status: 403 }));

  await expect(askRadar("Consultar viagens")).rejects.toThrow(
    new Error(message),
  );
  expect(toastError).toHaveBeenCalledExactlyOnceWith(message);
});

test("apresenta a mensagem alternativa quando o Radar está indisponível sem detalhes", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

  await expect(askRadar("Consultar viagens")).rejects.toThrow(
    new Error("Não foi possível falar com o Radar."),
  );
});

test("propaga falhas de rede sem tentar interpretar uma resposta inexistente", async () => {
  const error = new TypeError("Falha de conexão");
  fetchMock.mockRejectedValueOnce(error);

  await expect(askRadar("Consultar viagens")).rejects.toBe(error);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
