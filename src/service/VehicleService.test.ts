import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import {
  createVehicle,
  deleteVehicle,
  getVehicleByDriver,
  listVehicles,
  updateVehicle,
  updateVehicleDriver,
} from "./VehicleService";

const { fetchMock, expectRequest } = mockHttp();
const vehicle = { id: "veiculo-1", plate: "ABC1D23", capacity: 24 };
const details = {
  plate: vehicle.plate,
  capacity: vehicle.capacity,
  driverId: null,
};

test("retorna a frota recebida do backend", async () => {
  fetchMock.mockResolvedValueOnce(Response.json([vehicle]));

  await expect(listVehicles()).resolves.toEqual([vehicle]);
  expectRequest("/vehicles");
});

test("cadastra e devolve o veículo", async () => {
  const request = { ...details, vehicleType: "BUS" } as const;
  const created = { ...vehicle, vehicleType: "BUS" };
  fetchMock.mockResolvedValueOnce(Response.json(created, { status: 201 }));

  await expect(createVehicle(request)).resolves.toEqual(created);
  expectRequest("/vehicles", "POST", { ...details, vehicleType: "BUS" });
});

test("atualiza o veículo selecionado incluindo seu estado operacional", async () => {
  const request = { ...details, status: "OUT_OF_OPERATION" } as const;
  const updated = { ...vehicle, status: request.status };
  fetchMock.mockResolvedValueOnce(Response.json(updated));

  await expect(updateVehicle(vehicle.id, request)).resolves.toEqual(updated);
  expectRequest("/vehicles/veiculo-1", "PUT", request);
});

test("exclui o veículo selecionado", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(deleteVehicle(vehicle.id)).resolves.toBeUndefined();
  expectRequest("/vehicles/veiculo-1", "DELETE");
});

test("altera apenas o vínculo do motorista no veículo selecionado", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

  await expect(
    updateVehicleDriver("motorista-1", { vehicleId: vehicle.id }),
  ).resolves.toBeUndefined();
  expectRequest("/vehicles/veiculo-1", "PATCH", { driverId: "motorista-1" });
});

test("retorna o veículo vinculado ao motorista", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(vehicle));

  await expect(getVehicleByDriver("motorista-1")).resolves.toEqual(vehicle);
  expectRequest("/vehicles/drivers/motorista-1");
});

test("retorna null quando o motorista não tem veículo", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));

  await expect(getVehicleByDriver("motorista-1")).resolves.toBeNull();
});

test("propaga falhas na consulta de veículo com status diferente de 404", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

  await expect(getVehicleByDriver("motorista-1")).rejects.toThrow(
    new Error("Erro ao buscar veículo"),
  );
});
