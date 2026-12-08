import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import {
  createNewDriver,
  deactivateDriver,
  getCurrentUser,
  listDrivers,
  listStudents,
  updateDriverInfo,
} from "./UserService";

const { fetchMock, expectRequest } = mockHttp();
const driver = {
  id: "motorista-1",
  name: "Ana Silva",
  cpf: "123.456.789-00",
  email: "ana@example.test",
};
const driverDetails = {
  name: driver.name,
  cpf: driver.cpf,
  email: driver.email,
};

test("consulta o usuário atual com o token da sessão", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(driver));

  await expect(getCurrentUser()).resolves.toEqual(driver);
  expectRequest("/users/me");
});

test("propaga a recusa ao consultar o usuário atual", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));

  await expect(getCurrentUser()).rejects.toThrow(
    new Error("Erro ao buscar usuário"),
  );
});

test("associa o veículo de cada motorista pela consulta do seu ID", async () => {
  const otherDriver = { ...driver, id: "motorista-2" };
  const vehicle = { id: "veiculo-1", plate: "ABC1D23" };
  fetchMock
    .mockResolvedValueOnce(Response.json([driver, otherDriver]))
    .mockResolvedValueOnce(Response.json(vehicle))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));

  await expect(listDrivers()).resolves.toEqual([
    { ...driver, vehicle },
    { ...otherDriver, vehicle: null },
  ]);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "https://api.example.test/users/drivers",
    "https://api.example.test/vehicles/drivers/motorista-1",
    "https://api.example.test/vehicles/drivers/motorista-2",
  ]);
});

test("envia nome, CPF e e-mail no cadastro de motorista", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(driver, { status: 201 }));

  await expect(createNewDriver(driverDetails)).resolves.toEqual(driver);
  expectRequest("/users/drivers", "POST", driverDetails);
});

test("atualiza os dados do motorista pelo seu ID", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(
    updateDriverInfo(driver.id, driverDetails),
  ).resolves.toBeUndefined();
  expectRequest("/auth/driver/motorista-1/update", "PUT", driverDetails);
});

test("desativa o motorista pelo seu ID", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(deactivateDriver(driver.id)).resolves.toBeUndefined();
  expectRequest("/auth/driver/motorista-1/delete", "DELETE");
});

test.each([
  [0, 0, 0, true, "ACTIVE"],
  [2, 3, 67, true, "ACTIVE"],
  [5, 4, 100, false, "INACTIVE"],
])(
  "mapeia %i viagens concluídas de %i e preserva a paginação",
  async (completedTrips, trips, frequency, active, status) => {
    const student = {
      id: "abcd-123",
      name: "Leo",
      email: "leo@example.test",
      score: 4,
      completedTrips,
      trips,
    };
    const page = { number: 2, size: 10, totalPages: 3, totalElements: 21 };
    fetchMock.mockResolvedValueOnce(
      Response.json({ content: [{ ...student, active }], page }),
    );

    await expect(listStudents(2, 10)).resolves.toEqual({
      content: [{ ...student, code: "A-ABCD", frequency, status }],
      page,
    });
    expectRequest("/users/students?page=2&size=10");
  },
);

test.each([
  ["listar motoristas", () => listDrivers(), "Erro ao listar motoristas"],
  [
    "criar motorista",
    () => createNewDriver(driverDetails),
    "Erro ao criar motorista",
  ],
  [
    "atualizar motorista",
    () => updateDriverInfo(driver.id, driverDetails),
    "Erro ao atualizar motorista",
  ],
  [
    "desativar motorista",
    () => deactivateDriver(driver.id),
    "Erro ao desativar motorista",
  ],
] as const)(
  "propaga a rejeição ao %s",
  async (_operation, request, message) => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(request()).rejects.toThrow(message);
  },
);
