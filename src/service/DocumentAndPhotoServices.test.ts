import { describe, expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import {
  evaluateDriverDocument,
  fetchDriverCnh,
  fetchDriverPhoto,
  uploadDriverCnh,
  uploadDriverPhoto,
} from "./DriverDocumentService";
import { listEntityPhotos, uploadEntityPhoto } from "./EntityPhotoService";
import {
  listInstitutionPhotos,
  uploadInstitutionPhoto,
} from "./InstitutionPhotoService";
import {
  getCurrentUserPhoto,
  updateCurrentUser,
  uploadCurrentUserPhoto,
} from "./ProfileService";
import {
  evaluateStudentEnrollmentCertificate,
  fetchStudentEnrollmentCertificate,
} from "./StudentDocumentService";
import { listUserPhotos } from "./UserPhotoService";

const { fetchMock, expectRequest } = mockHttp();
const image = {
  id: "foto-1",
  url: "https://arquivos.example.test/foto.png",
  originalFilename: "foto.png",
};
const document = {
  id: "documento-1",
  url: "https://arquivos.example.test/documento.pdf",
  originalFilename: "documento.pdf",
  validationStatus: "ANALYSIS",
};

test.each([
  {
    label: "CNH do motorista",
    upload: (file: File) => uploadDriverCnh("motorista-1", file),
    path: "/documents/cnh/drivers/motorista-1",
    response: document,
    result: document,
  },
  {
    label: "foto do motorista",
    upload: (file: File) => uploadDriverPhoto("motorista-1", file),
    path: "/files/users/profile-pic/drivers/motorista-1",
    response: image,
    result: image,
  },
  {
    label: "foto do perfil",
    upload: uploadCurrentUserPhoto,
    path: "/files/users/profile-pic",
    response: image,
    result: image.url,
  },
  {
    label: "foto da instituição",
    upload: (file: File) => uploadInstitutionPhoto("escola-1", file),
    path: "/files/institutions/escola-1/photos",
    response: image,
    result: image,
  },
  {
    label: "foto de um veículo",
    upload: (file: File) => uploadEntityPhoto("vehicles", "veiculo-1", file),
    path: "/files/vehicles/veiculo-1/photos",
    response: image,
    result: image,
  },
  {
    label: "foto de um ponto de embarque",
    upload: (file: File) => uploadEntityPhoto("board-points", "ponto-1", file),
    path: "/files/board-points/ponto-1/photos",
    response: image,
    result: image,
  },
])(
  "envia $label como multipart e devolve o resultado",
  async ({ upload, path, response, result }) => {
    const file = new File(["conteúdo fictício"], response.originalFilename);
    fetchMock.mockResolvedValueOnce(Response.json(response, { status: 201 }));

    await expect(upload(file)).resolves.toEqual(result);
    expectRequest(path, "POST");
    const init = fetchMock.mock.calls[0][1];
    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get("file")).toBe(file);
  },
);

describe.each([
  [
    "CNH",
    () => fetchDriverCnh("motorista-1"),
    "/documents/cnh/motorista-1",
    document,
    document,
    "Erro ao buscar CNH",
  ],
  [
    "comprovante de matrícula",
    () => fetchStudentEnrollmentCertificate("aluno-1"),
    "/documents/enrollment-certificate/aluno-1",
    document,
    document,
    "Erro ao buscar comprovante de matrícula",
  ],
  [
    "foto do motorista",
    () => fetchDriverPhoto("motorista-1"),
    "/files/users/profile-pic/drivers/motorista-1",
    image,
    image.url,
    "Erro ao buscar foto do motorista",
  ],
  [
    "foto do perfil",
    getCurrentUserPhoto,
    "/files/users/profile-pic",
    image,
    image.url,
    "Não foi possível carregar sua foto",
  ],
] as const)(
  "consulta de %s",
  (_label, request, path, body, result, message) => {
    test("retorna o documento ou o endereço da foto", async () => {
      fetchMock.mockResolvedValueOnce(Response.json(body));

      await expect(request()).resolves.toEqual(result);
      expectRequest(path);
    });

    test("retorna null quando o recurso está ausente", async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));

      await expect(request()).resolves.toBeNull();
    });

    test("propaga a falha quando o status é diferente de 404", async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

      await expect(request()).rejects.toThrow(new Error(message));
    });
  },
);

test.each([
  ["CNH", evaluateDriverDocument, "APPROVED"],
  [
    "comprovante de matrícula",
    evaluateStudentEnrollmentCertificate,
    "REJECTED",
  ],
] as const)(
  "envia o estado de avaliação de %s na URL",
  async (_label, evaluate, status) => {
    const result = { ...document, validationStatus: status };
    fetchMock.mockResolvedValueOnce(Response.json(result));

    await expect(evaluate(document.id, status)).resolves.toEqual(result);
    expectRequest(
      `/documents/evaluate/documento-1?evaluation_status=${status}`,
      "PATCH",
    );
  },
);

test("atualiza nome, e-mail e CPF do perfil", async () => {
  const profile = {
    name: "Ana Silva",
    email: "ana@example.test",
    cpf: "123.456.789-00",
  };
  const result = { id: "usuario-1", ...profile };
  fetchMock.mockResolvedValueOnce(Response.json(result));

  await expect(updateCurrentUser(profile)).resolves.toEqual(result);
  expectRequest("/users/update", "PUT", profile);
});

test.each([
  [
    "instituição",
    () => listInstitutionPhotos("escola-1"),
    "/files/institutions/escola-1/photos",
  ],
  [
    "veículo",
    () => listEntityPhotos("vehicles", "veiculo-1"),
    "/files/vehicles/veiculo-1/photos",
  ],
  [
    "ponto de embarque",
    () => listEntityPhotos("board-points", "ponto-1"),
    "/files/board-points/ponto-1/photos",
  ],
] as const)(
  "lista as fotos do recurso %s pelo ID",
  async (_label, request, path) => {
    fetchMock.mockResolvedValueOnce(Response.json([image]));

    await expect(request()).resolves.toEqual([image]);
    expectRequest(path);
  },
);

test("envia os IDs dos usuários e preserva a associação de cada foto", async () => {
  const photos = [{ ...image, userId: "usuario-2" }];
  fetchMock.mockResolvedValueOnce(Response.json(photos));

  await expect(listUserPhotos(["usuario-1", "usuario-2"])).resolves.toEqual(
    photos,
  );
  expectRequest("/files/users/profile-pic/users", "POST", {
    usersId: ["usuario-1", "usuario-2"],
  });
});

test("devolve lista vazia sem consulta quando não há IDs de usuários", async () => {
  await expect(listUserPhotos([])).resolves.toEqual([]);
  expect(fetchMock).not.toHaveBeenCalled();
});
