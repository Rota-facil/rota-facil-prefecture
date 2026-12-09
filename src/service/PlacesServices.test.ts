import { describe, expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import {
  createBoardPoint,
  deleteBoardPoint,
  listBoardPoints,
  updateBoardPoint,
} from "./BoardPointService";
import {
  createInstitution,
  deleteInstitution,
  listInstitutions,
  listInstitutionsPage,
  updateInstitution,
} from "./InstitutionService";

const { fetchMock, expectRequest } = mockHttp();
const coordinates = {
  name: "Praça Central",
  latitude: -6.78,
  longitude: -38.55,
};
const place = { id: "local-1", ...coordinates };
const page = { number: 1, size: 5, totalElements: 6, totalPages: 2 };
const institution = { ...place, routeCount: 0, routes: [] };

describe.each([
  {
    resource: "ponto de embarque",
    path: "/places/board-points",
    list: listBoardPoints,
    create: createBoardPoint,
    update: updateBoardPoint,
    remove: deleteBoardPoint,
    expectedPlace: { ...place, routeCount: 0, createdAtLabel: "Cadastrado" },
    deleteError: "Erro ao excluir ponto de embarque",
  },
  {
    resource: "instituição",
    path: "/places/institutions",
    list: listInstitutionsPage,
    create: createInstitution,
    update: updateInstitution,
    remove: deleteInstitution,
    expectedPlace: institution,
    deleteError: "Erro ao excluir instituição",
  },
])(
  "$resource",
  ({ path, list, create, update, remove, expectedPlace, deleteError }) => {
    test("preserva coordenadas e metadados ao listar uma página", async () => {
      fetchMock.mockResolvedValueOnce(
        Response.json({ content: [place], page }),
      );

      await expect(list(1, 5)).resolves.toEqual({
        content: [expectedPlace],
        page,
      });
      expectRequest(`${path}?page=1&size=5`);
    });

    test("cadastra o local e retorna suas coordenadas", async () => {
      fetchMock.mockResolvedValueOnce(Response.json(place, { status: 201 }));

      await expect(create(coordinates)).resolves.toEqual(expectedPlace);
      expectRequest(path, "POST", coordinates);
    });

    test("atualiza o local pelo identificador", async () => {
      fetchMock.mockResolvedValueOnce(Response.json(place));

      await expect(update(place.id, coordinates)).resolves.toEqual(
        expectedPlace,
      );
      expectRequest(`${path}/local-1`, "PUT", coordinates);
    });

    test("exclui o local pelo identificador", async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

      await expect(remove(place.id)).resolves.toBeUndefined();
      expectRequest(`${path}/local-1`, "DELETE");
    });

    test("informa quando o backend recusa a exclusão", async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 409 }));

      await expect(remove(place.id)).rejects.toThrow(new Error(deleteError));
    });
  },
);

test("retorna somente o conteúdo da primeira página na lista simples de instituições", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ content: [place], page }));

  await expect(listInstitutions()).resolves.toEqual([institution]);
  expectRequest("/places/institutions?page=0&size=100");
});
