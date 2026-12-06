// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  listEntityPhotos,
  uploadEntityPhoto,
} from "@/service/EntityPhotoService";
import { listDrivers } from "@/service/UserService";
import {
  createVehicle,
  deleteVehicle,
  listVehicles,
  updateVehicle,
} from "@/service/VehicleService";
import { tripFixture } from "@/test/trip.test-support";
import type { DriverEntity } from "@/types/entites/DriverEntity";
import type { VehicleEntity } from "@/types/entites/VehicleEntity";
import { DriverStatus } from "@/types/enums/DriverStatus";
import Vehicles from "./Vehicles";

vi.mock("@/service/VehicleService", () => ({
  createVehicle: vi.fn(),
  deleteVehicle: vi.fn(),
  listVehicles: vi.fn(),
  updateVehicle: vi.fn(),
}));
vi.mock("@/service/EntityPhotoService", () => ({
  listEntityPhotos: vi.fn(),
  uploadEntityPhoto: vi.fn(),
}));
vi.mock("@/service/UserService", () => ({ listDrivers: vi.fn() }));

const vehicle: VehicleEntity = {
  ...tripFixture.vehicle,
  status: "OPERATION",
  vehicleType: "BUS",
};
const driver: DriverEntity = {
  id: "motorista-1",
  name: "Ana Lima",
  cpf: "12345678900",
  email: "ana@example.test",
  initials: "AL",
  score: 0,
  completedTrips: 0,
  status: DriverStatus.AVAILABLE,
  prefecture: { id: "prefeitura-1", name: "Aurora" },
  createdAt: "2026-07-01",
  documentationStatus: "COMPLETE",
};
const photo = {
  id: "foto-1",
  url: "https://example.test/frota.png",
  originalFilename: "frota.png",
};

beforeEach(() => {
  vi.mocked(listVehicles).mockResolvedValue([vehicle]);
  vi.mocked(listDrivers).mockResolvedValue([driver]);
  vi.mocked(listEntityPhotos).mockResolvedValue([photo]);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("cadastra veículo com placa normalizada, tipo, motorista e foto", async () => {
  const created: VehicleEntity = {
    ...vehicle,
    id: "veiculo-2",
    plate: "DEF4G56",
    vehicleType: "VAN",
    capacity: 16,
  };
  vi.mocked(createVehicle).mockResolvedValueOnce(created);
  vi.mocked(uploadEntityPhoto).mockResolvedValueOnce(photo);
  vi.mocked(listVehicles)
    .mockResolvedValueOnce([vehicle])
    .mockResolvedValueOnce([vehicle, created]);
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:foto");
    },
  );

  render(<Vehicles />);
  await screen.findByRole("img", { name: "Foto do veículo ABC1D23" });
  await waitFor(() => expect(listDrivers).toHaveBeenCalledTimes(1));
  click("Novo veículo");
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: " def4g56 " },
  });
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "16" } });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "VAN" } });
  click("Sem motorista");
  click(/Ana Lima/);
  const file = new File(["foto"], "frota.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Selecionar foto do veículo"), {
    target: { files: [file] },
  });
  click("Cadastrar veículo");

  expect(createVehicle).toHaveBeenCalledExactlyOnceWith({
    plate: "DEF4G56",
    capacity: 16,
    driverId: driver.id,
    vehicleType: "VAN",
  });
  await screen.findByRole("heading", { name: "DEF4G56" });
  expect(uploadEntityPhoto).toHaveBeenCalledExactlyOnceWith(
    "vehicles",
    created.id,
    file,
  );
  expect(screen.getByText("Tipo: Van")).toBeTruthy();
});

test("cancela a edição e depois persiste a mudança de status e de lotação", async () => {
  const updated: VehicleEntity = {
    ...vehicle,
    capacity: 30,
    status: "OUT_OF_OPERATION",
  };
  vi.mocked(updateVehicle).mockResolvedValueOnce(updated);
  vi.mocked(listVehicles)
    .mockResolvedValueOnce([vehicle])
    .mockResolvedValueOnce([updated]);
  render(<Vehicles />);
  await screen.findByRole("heading", { name: "ABC1D23" });
  click("Ver detalhe");
  click("Editar");
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "30" } });
  click("Cancelar");
  expect(updateVehicle).not.toHaveBeenCalled();
  click("Editar");
  expect(screen.getByRole<HTMLInputElement>("spinbutton").value).toBe("24");
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "30" } });
  click("Em operação");
  click("Fora de operação");
  click("Salvar alterações");
  expect(updateVehicle).toHaveBeenCalledExactlyOnceWith(vehicle.id, {
    plate: vehicle.plate,
    capacity: 30,
    status: "OUT_OF_OPERATION",
    driverId: null,
  });
  await waitFor(() => expect(screen.getAllByText("30")).toHaveLength(2));
});

test("exclui o veículo após confirmação e atualiza a contagem", async () => {
  vi.mocked(deleteVehicle).mockResolvedValueOnce(undefined);
  vi.mocked(listVehicles)
    .mockResolvedValueOnce([vehicle])
    .mockResolvedValueOnce([]);
  render(<Vehicles />);
  await screen.findByRole("heading", { name: "ABC1D23" });
  click("Excluir veículo ABC1D23");
  expect(screen.getByText(/Deseja excluir o veículo ABC1D23/)).toBeTruthy();
  click("Cancelar");
  expect(deleteVehicle).not.toHaveBeenCalled();
  click("Excluir veículo ABC1D23");
  click("Excluir veículo");
  expect(await screen.findByText("0 veículo cadastrado(s)")).toBeTruthy();
  expect(deleteVehicle).toHaveBeenCalledExactlyOnceWith(vehicle.id);
});
