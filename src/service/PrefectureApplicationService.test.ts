import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import type { PrefectureApplicationForm } from "../types/PrefectureApplication";
import {
  activateInvitation,
  createPrefectureApplication,
  deleteManagedPrefecture,
  evaluatePrefectureApplication,
  getPrefectureApplication,
  getPrefectureApplicationDocuments,
  getPrefectureOverview,
  getPublicApplication,
  listManagedPrefectures,
  listPrefectureApplications,
  validateInvitation,
} from "./PrefectureApplicationService";

const { fetchMock, expectRequest } = mockHttp();
const application = {
  id: "pedido-1",
  name: "Prefeitura de Aurora",
  status: "ANALYSIS",
};
const form: PrefectureApplicationForm = {
  prefectureName: application.name,
  municipality: "Aurora",
  state: "CE",
  region: "NORTH_EAST",
  ibgeCode: "2301703",
  cnpj: "00.000.000/0001-00",
  institutionalEmail: "contato@example.test",
  institutionalPhone: "8800000000",
  responsibleName: "Ana Silva",
  responsibleRole: "Gestora",
  responsibleCpf: "123.456.789-00",
  responsibleEmail: "ana@example.test",
  responsiblePhone: "88900000000",
  privacyAccepted: true,
};

test("propaga a recusa do backend ao enviar uma solicitação", async () => {
  const message = "Já existe uma solicitação para este município.";
  fetchMock.mockResolvedValueOnce(Response.json({ message }, { status: 409 }));
  await expect(createPrefectureApplication(form, [])).rejects.toThrow(
    new Error(message),
  );
});

test("informa indisponibilidade ao enviar uma solicitação sem detalhes do backend", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({}, { status: 503 }));
  await expect(createPrefectureApplication(form, [])).rejects.toThrow(
    new Error("Não foi possível enviar a solicitação"),
  );
});

test.each(["2301703", ""])(
  "envia a solicitação e seus anexos em multipart com código IBGE %j",
  async (ibgeCode) => {
    const result = { id: application.id, publicAccessToken: "token-publico" };
    const attachments = [
      new File(["documento fictício"], "oficio.pdf", {
        type: "application/pdf",
      }),
      new File(["imagem fictícia"], "comprovante.png", { type: "image/png" }),
    ];
    fetchMock.mockResolvedValueOnce(Response.json(result, { status: 201 }));

    await expect(
      createPrefectureApplication({ ...form, ibgeCode }, attachments),
    ).resolves.toEqual(result);
    expectRequest("/prefecture-applications", "POST");
    const init = fetchMock.mock.calls[0][1];
    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
    expect(init?.body).toBeInstanceOf(FormData);
    const body = init?.body as FormData;
    const metadata = body.get("request") as Blob;
    expect(metadata.type).toBe("application/json");
    expect(JSON.parse(await metadata.text())).toEqual({
      name: application.name,
      municipality: form.municipality,
      state: form.state,
      region: "NORTH_EAST",
      ibgeCode: ibgeCode || null,
      cnpj: form.cnpj,
      institutionalEmail: form.institutionalEmail,
      institutionalPhone: form.institutionalPhone,
      responsibleName: form.responsibleName,
      responsibleEmail: form.responsibleEmail,
      responsiblePhone: form.responsiblePhone,
      responsibleCpf: form.responsibleCpf,
    });
    expect(body.getAll("files")).toEqual(attachments);
  },
);

test("consulta a solicitação por token público codificado sem exigir sessão", async () => {
  localStorage.removeItem("access_token");
  fetchMock.mockResolvedValueOnce(Response.json(application));

  await expect(getPublicApplication("a+b/c")).resolves.toEqual(application);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    "https://api.example.test/prefecture-applications?public_access_token=a%2Bb%2Fc",
    { headers: {} },
  );
});

test("lista solicitações com filtros, paginação e metadados do backend", async () => {
  const response = {
    content: [application],
    page: { number: 2, size: 5, totalPages: 3, totalElements: 11 },
  };
  fetchMock.mockResolvedValueOnce(Response.json(response));

  await expect(
    listPrefectureApplications({
      status: "ANALYSIS",
      search: "Vila Nova",
      page: 2,
      size: 5,
    }),
  ).resolves.toEqual(response);
  expectRequest(
    "/prefecture-applications/list?status=ANALYSIS&search=Vila+Nova&page=2&size=5",
  );
});

test("usa a primeira página quando não há filtros", async () => {
  const response = {
    content: [],
    page: { number: 0, size: 10, totalPages: 0, totalElements: 0 },
  };
  fetchMock.mockResolvedValueOnce(Response.json(response));

  await expect(listPrefectureApplications()).resolves.toEqual(response);
  expectRequest("/prefecture-applications/list?page=0&size=10");
});

test("envia a decisão e o motivo ao avaliar uma solicitação", async () => {
  const reason = "Documento ilegível";
  const result = {
    ...application,
    status: "REJECTED",
    rejectionReason: reason,
  };
  fetchMock.mockResolvedValueOnce(Response.json(result));

  await expect(
    evaluatePrefectureApplication("pedido/1", "REJECTED", reason),
  ).resolves.toEqual(result);
  expectRequest("/prefecture-applications/evaluate/pedido%2F1", "POST", {
    status: "REJECTED",
    reasonOfRejection: reason,
  });
});

test.each([
  [
    "detalhes da solicitação",
    () => getPrefectureApplication(application.id),
    "/prefecture-applications/pedido-1",
    application,
  ],
  [
    "documentos da solicitação",
    () => getPrefectureApplicationDocuments("pedido/1"),
    "/files/prefecture-applications/documents/pedido%2F1",
    [{ id: "arquivo-1", originalFilename: "oficio.pdf" }],
  ],
  [
    "prefeituras gerenciadas",
    listManagedPrefectures,
    "/prefectures",
    [{ id: "prefeitura-1", name: "Aurora", region: "NORTH_EAST" }],
  ],
  [
    "indicadores da prefeitura",
    () => getPrefectureOverview("prefeitura/1"),
    "/prefectures/prefeitura%2F1/overview",
    { id: "prefeitura/1", activeStudents: 42 },
  ],
  [
    "convite codificado",
    () => validateInvitation("a+b/c"),
    "/prefecture-invitations/a%2Bb%2Fc",
    { prefectureName: "Aurora", email: "ana@example.test" },
  ],
] as const)(
  "consulta %s no caminho esperado",
  async (_label, request, path, body) => {
    fetchMock.mockResolvedValueOnce(Response.json(body));

    await expect(request()).resolves.toEqual(body);
    expectRequest(path);
  },
);

test("envia token e senha ao ativar um convite", async () => {
  const session = { accessToken: "novo-token" };
  fetchMock.mockResolvedValueOnce(Response.json(session));

  await expect(
    activateInvitation("convite-1", "senha-ficticia"),
  ).resolves.toEqual(session);
  expectRequest("/prefecture-invitations/activate", "POST");
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
    token: "convite-1",
    password: "senha-ficticia",
  });
});

test("envia a exclusão da prefeitura com seu identificador codificado", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(null));

  await expect(deleteManagedPrefecture("prefeitura/1")).resolves.toBeNull();
  expectRequest("/prefectures/prefeitura%2F1", "DELETE");
});

test("propaga a mensagem do backend quando o convite expirou", async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ detail: "Convite expirado" }, { status: 410 }),
  );

  await expect(validateInvitation("convite-expirado")).rejects.toThrow(
    new Error("Convite expirado"),
  );
});
