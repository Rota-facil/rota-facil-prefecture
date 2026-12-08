// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Drivers from "@/components/organims/drivers/drivers";
import {
  evaluateDriverDocument,
  fetchDriverCnh,
  uploadDriverCnh,
  uploadDriverPhoto,
} from "@/service/DriverDocumentService";
import { listUserPhotos } from "@/service/UserPhotoService";
import {
  createNewDriver,
  deactivateDriver,
  listDrivers,
  updateDriverInfo,
} from "@/service/UserService";
import { listVehicles, updateVehicleDriver } from "@/service/VehicleService";
import type { DriverEntity } from "@/types/entites/DriverEntity";
import type { VehicleEntity } from "@/types/entites/VehicleEntity";
import { DriverStatus } from "@/types/enums/DriverStatus";
import DriverDetailsModal from "./DriverDetailsModal";

vi.mock("@/service/VehicleService", () => ({
  listVehicles: vi.fn(),
  updateVehicleDriver: vi.fn(),
}));
vi.mock("@/service/UserService", () => ({
  listDrivers: vi.fn(),
  deactivateDriver: vi.fn(),
  updateDriverInfo: vi.fn(),
  createNewDriver: vi.fn(),
}));
vi.mock("@/service/UserPhotoService", () => ({ listUserPhotos: vi.fn() }));
vi.mock("@/service/DriverDocumentService", () => ({
  fetchDriverCnh: vi.fn(),
  uploadDriverCnh: vi.fn(),
  uploadDriverPhoto: vi.fn(),
  evaluateDriverDocument: vi.fn(),
}));
vi.mock("@/components/molecules/feedbacks/UserFeedbackPanel", () => ({
  default: () => null,
}));

const vehicle: VehicleEntity = {
  id: 21,
  prefectureId: "prefeitura-1",
  capacity: 16,
  plate: "ABC1D23",
  vehicleType: "VAN",
  createdAt: new Date("2026-01-01"),
};
const otherVehicle = { ...vehicle, id: 22, plate: "DEF4G56" };
const fields = {
  name: "Ana Silva",
  cpf: "000.000.000-00",
  email: "ana@example.test",
};
const driver: DriverEntity = {
  ...fields,
  id: "motorista-1",
  initials: "AS",
  score: 0,
  completedTrips: 0,
  status: DriverStatus.AVAILABLE,
  prefecture: { id: "prefeitura-1", name: "Aurora" },
  createdAt: "01/01/2026",
  documentationStatus: "Docs: Em dia",
  vehicle,
};

beforeEach(() => {
  vi.mocked(listDrivers).mockResolvedValue([driver]);
  vi.mocked(listUserPhotos).mockResolvedValue([]);
  vi.mocked(listVehicles).mockResolvedValue([vehicle, otherVehicle]);
  vi.mocked(fetchDriverCnh).mockResolvedValue(null);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function openModal(mode: "create" | "details") {
  const onCreate = vi.fn();
  const onEdit = vi.fn();
  const view = render(
    <DriverDetailsModal
      driver={driver}
      open
      mode={mode}
      onClose={vi.fn()}
      onCreate={onCreate}
      onEdit={onEdit}
    />,
  );
  return { ...view, onCreate, onEdit };
}

test("bloqueia cadastro inválido e mostra a mensagem do schema", async () => {
  const { onCreate } = openModal("create");
  fireEvent.click(screen.getByRole("button", { name: "Cadastrar motorista" }));
  expect(
    await screen.findByText("Nome deve ter ao menos 3 caracteres"),
  ).toBeTruthy();
  expect(onCreate).not.toHaveBeenCalled();
});

test.each([false, true])(
  "envia o cadastro com anexos presentes = %s",
  async (includeFiles) => {
    const { onCreate } = openModal("create");
    const name = screen.getByLabelText<HTMLInputElement>("Nome do motorista");
    fireEvent.change(name, { target: { value: fields.name } });
    fireEvent.change(screen.getByLabelText("CPF"), {
      target: { value: fields.cpf },
    });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: fields.email },
    });

    const photo = includeFiles
      ? new File(["foto"], "foto.png", { type: "image/png" })
      : undefined;
    const cnh = includeFiles
      ? new File(["cnh"], "cnh.pdf", { type: "application/pdf" })
      : undefined;
    if (photo && cnh) {
      fireEvent.change(screen.getByLabelText("Foto do motorista"), {
        target: { files: [photo] },
      });
      fireEvent.change(screen.getByLabelText("CNH em PDF"), {
        target: { files: [cnh] },
      });
    }

    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar motorista" }),
    );
    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledExactlyOnceWith(fields, photo, cnh),
    );
    expect(name.value).toBe("");
  },
);

test("salva alterações cadastrais e envia o ID do novo veículo", async () => {
  const { container, onEdit } = openModal("details");
  fireEvent.click(screen.getByRole("button", { name: "Editar cadastro" }));
  const currentVehicle = await screen.findByRole("button", {
    name: vehicle.plate,
  });
  fireEvent.click(currentVehicle);
  fireEvent.click(screen.getByRole("button", { name: /DEF4G56/ }));
  const name = container.querySelector('input[name="name"]');
  if (!name) throw new Error("O campo de nome não foi renderizado");
  fireEvent.change(name, { target: { value: "Ana Souza" } });

  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() =>
    expect(onEdit).toHaveBeenCalledExactlyOnceWith(
      { ...fields, name: "Ana Souza", vehicleId: "22" },
      undefined,
      undefined,
    ),
  );
  await screen.findByRole("button", { name: "Editar cadastro" });
});

test("salvar edição sem mudanças recarrega a lista sem chamadas de escrita", async () => {
  render(<Drivers />);
  fireEvent.click(await screen.findByRole("button", { name: "Ver perfil" }));
  fireEvent.click(screen.getByRole("button", { name: "Editar cadastro" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

  await screen.findByRole("button", { name: "Editar cadastro" });
  expect(listDrivers).toHaveBeenCalledTimes(2);
  expect(updateDriverInfo).not.toHaveBeenCalled();
  expect(updateVehicleDriver).not.toHaveBeenCalled();
  expect(uploadDriverPhoto).not.toHaveBeenCalled();
  expect(uploadDriverCnh).not.toHaveBeenCalled();
});

test("cancelar preserva a lista e confirmar desativa o motorista e atualiza a lista", async () => {
  vi.mocked(listDrivers)
    .mockResolvedValueOnce([driver])
    .mockResolvedValueOnce([]);
  render(<Drivers />);
  const remove = await screen.findByRole("button", {
    name: "Excluir motorista",
  });
  fireEvent.click(remove);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(deactivateDriver).not.toHaveBeenCalled();
  expect(screen.getByText(driver.name)).toBeTruthy();

  fireEvent.click(remove);
  const [, confirm] = screen.getAllByRole("button", {
    name: "Excluir motorista",
  });
  fireEvent.click(confirm);

  expect(await screen.findByText("0 motorista(s) cadastrado(s)")).toBeTruthy();
  expect(deactivateDriver).toHaveBeenCalledExactlyOnceWith(driver.id);
  expect(screen.queryByText(driver.name)).toBeNull();
});

test("cadastra o motorista com foto e CNH e atualiza a lista pelo ID retornado", async () => {
  const created = { ...driver, id: "novo-motorista", name: "Joana Silva" };
  const photo = new File(["foto"], "foto.png", { type: "image/png" });
  const cnh = new File(["cnh"], "habilitacao.pdf", { type: "application/pdf" });
  vi.mocked(listDrivers)
    .mockResolvedValueOnce([driver])
    .mockResolvedValueOnce([driver, created]);
  vi.mocked(createNewDriver).mockResolvedValueOnce(created);
  vi.mocked(uploadDriverPhoto).mockResolvedValueOnce({
    id: "foto",
    originalFilename: photo.name,
    url: "https://example.test/joana.png",
  });
  vi.mocked(uploadDriverCnh).mockResolvedValueOnce({
    id: "cnh",
    originalFilename: cnh.name,
    url: "https://example.test/cnh.pdf",
    validationStatus: "ANALYSIS",
  });

  render(<Drivers />);
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Novo motorista" })),
  );
  fireEvent.change(screen.getByLabelText("Nome do motorista"), {
    target: { value: created.name },
  });
  fireEvent.change(screen.getByLabelText("CPF"), {
    target: { value: created.cpf },
  });
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: created.email },
  });
  fireEvent.change(screen.getByLabelText("Foto do motorista"), {
    target: { files: [photo] },
  });
  fireEvent.change(screen.getByLabelText("CNH em PDF"), {
    target: { files: [cnh] },
  });
  await act(async () =>
    fireEvent.click(
      screen.getByRole("button", { name: "Cadastrar motorista" }),
    ),
  );

  expect(await screen.findByText(created.name)).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Cadastrar motorista" }),
  ).toBeNull();
  expect(createNewDriver).toHaveBeenCalledExactlyOnceWith({
    ...fields,
    name: created.name,
  });
  expect(uploadDriverPhoto).toHaveBeenCalledExactlyOnceWith(created.id, photo);
  expect(uploadDriverCnh).toHaveBeenCalledExactlyOnceWith(created.id, cnh);
});

test("abre a prévia da CNH e publica o resultado da avaliação", async () => {
  const cnh = {
    id: "doc-1",
    originalFilename: "habilitacao.pdf",
    url: "https://example.test/cnh.pdf",
    validationStatus: "ANALYSIS" as const,
  };
  const onDocumentChanged = vi.fn();
  vi.mocked(fetchDriverCnh).mockResolvedValueOnce(cnh);
  vi.mocked(evaluateDriverDocument).mockResolvedValueOnce({
    ...cnh,
    validationStatus: "APPROVED",
  });
  render(
    <DriverDetailsModal
      driver={driver}
      open
      onClose={vi.fn()}
      onDocumentChanged={onDocumentChanged}
      onEdit={vi.fn()}
    />,
  );

  fireEvent.click(
    await screen.findByRole("button", { name: cnh.originalFilename }),
  );
  expect(screen.getByTitle(cnh.originalFilename).getAttribute("src")).toBe(
    cnh.url,
  );
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByTitle(cnh.originalFilename)).toBeNull();
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Aceitar" })),
  );
  expect(evaluateDriverDocument).toHaveBeenCalledExactlyOnceWith(
    cnh.id,
    "APPROVED",
  );
  expect(onDocumentChanged).toHaveBeenCalledExactlyOnceWith("APPROVED");
  expect(screen.getByText("Docs: Em dia")).toBeTruthy();
});

test("persiste a edição com substituição do veículo e dos anexos", async () => {
  const updated = { ...driver, name: "Ana Souza", vehicle: otherVehicle };
  const photo = new File(["foto"], "atualizada.png", { type: "image/png" });
  const cnh = new File(["cnh"], "nova.pdf", { type: "application/pdf" });
  vi.mocked(listDrivers)
    .mockResolvedValueOnce([driver])
    .mockResolvedValueOnce([updated]);
  vi.mocked(uploadDriverPhoto).mockResolvedValueOnce({
    id: "foto-nova",
    originalFilename: photo.name,
    url: "https://example.test/atualizada.png",
  });
  vi.mocked(uploadDriverCnh).mockResolvedValueOnce({
    id: "cnh-nova",
    originalFilename: cnh.name,
    url: "https://example.test/nova.pdf",
    validationStatus: "ANALYSIS",
  });
  const { container } = render(<Drivers />);

  fireEvent.click(await screen.findByRole("button", { name: "Ver perfil" }));
  fireEvent.click(screen.getByRole("button", { name: "Editar cadastro" }));
  fireEvent.click(await screen.findByRole("button", { name: vehicle.plate }));
  fireEvent.click(screen.getByRole("button", { name: /DEF4G56/ }));
  const name = container.querySelector('input[name="name"]');
  const photoInput = container.querySelector(
    'input[type="file"][accept*="image"]',
  );
  const cnhInput = container.querySelector('input[type="file"][accept*="pdf"]');
  if (!name || !photoInput || !cnhInput)
    throw new Error("Campos de edição indisponíveis");
  fireEvent.change(name, { target: { value: updated.name } });
  fireEvent.change(photoInput, { target: { files: [photo] } });
  fireEvent.change(cnhInput, { target: { files: [cnh] } });
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" })),
  );

  expect(updateDriverInfo).toHaveBeenCalledExactlyOnceWith(driver.id, {
    ...fields,
    name: updated.name,
  });
  expect(vi.mocked(updateVehicleDriver).mock.calls).toEqual([
    [driver.id, { vehicleId: String(vehicle.id) }],
    [driver.id, { vehicleId: String(otherVehicle.id) }],
  ]);
  expect(uploadDriverPhoto).toHaveBeenCalledExactlyOnceWith(driver.id, photo);
  expect(uploadDriverCnh).toHaveBeenCalledExactlyOnceWith(driver.id, cnh);
  expect(
    await screen.findByRole("button", { name: "Editar cadastro" }),
  ).toBeTruthy();
  expect(screen.getAllByText(updated.name).length).toBeGreaterThan(0);
});
