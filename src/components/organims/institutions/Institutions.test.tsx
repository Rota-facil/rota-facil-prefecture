// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { listInstitutionPhotos } from "@/service/InstitutionPhotoService";
import {
  createInstitution,
  deleteInstitution,
  listInstitutionsPage,
  updateInstitution,
} from "@/service/InstitutionService";
import Institutions from "./Institutions";

vi.mock("@/service/InstitutionService", () => ({
  createInstitution: vi.fn(),
  deleteInstitution: vi.fn(),
  listInstitutionsPage: vi.fn(),
  updateInstitution: vi.fn(),
}));
vi.mock("@/service/InstitutionPhotoService", () => ({
  listInstitutionPhotos: vi.fn(),
  uploadInstitutionPhoto: vi.fn(),
}));

const school = {
  id: "escola-1",
  name: "Escola Aurora",
  latitude: -6.8,
  longitude: -38.6,
  routeCount: 1,
  routes: [
    { id: "rota-1", code: "R01", name: "Linha Centro", shift: "MORNING" },
  ],
};
const north = { ...school, id: "escola-2", name: "Escola Norte" };

beforeEach(() => {
  vi.mocked(listInstitutionPhotos).mockResolvedValue([]);
  vi.mocked(listInstitutionsPage).mockImplementation(async (number, size) => ({
    content: [number === 0 ? school : north],
    page: { number, size, totalPages: 2, totalElements: 7 },
  }));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("abre os detalhes da instituição e atualiza o nome preservando as coordenadas", async () => {
  const updated = { ...school, name: "Escola Municipal Aurora" };
  vi.mocked(updateInstitution).mockResolvedValueOnce(updated);
  vi.mocked(listInstitutionsPage)
    .mockResolvedValueOnce({
      content: [school],
      page: { number: 0, size: 6, totalPages: 1, totalElements: 1 },
    })
    .mockResolvedValueOnce({
      content: [updated],
      page: { number: 0, size: 6, totalPages: 1, totalElements: 1 },
    });
  render(<Institutions />);
  await screen.findByRole("heading", { name: school.name });
  click("Ver detalhe");
  expect(screen.getByText("Linha Centro")).toBeTruthy();
  expect(screen.getByText("-6.800000")).toBeTruthy();

  click("Editar");
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "rascunho" },
  });
  click("Cancelar");
  expect(updateInstitution).not.toHaveBeenCalled();
  click("Editar");
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe(school.name);
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: ` ${updated.name} ` },
  });
  click("Salvar alterações");
  await screen.findByRole("heading", { name: updated.name });
  expect(updateInstitution).toHaveBeenCalledExactlyOnceWith(school.id, {
    name: updated.name,
    latitude: school.latitude,
    longitude: school.longitude,
  });
});

test("cadastra a instituição com as coordenadas preenchidas", async () => {
  vi.mocked(createInstitution).mockResolvedValueOnce(north);
  vi.mocked(listInstitutionsPage)
    .mockResolvedValueOnce({
      content: [],
      page: { number: 0, size: 6, totalPages: 0, totalElements: 0 },
    })
    .mockResolvedValueOnce({
      content: [north],
      page: { number: 0, size: 6, totalPages: 1, totalElements: 1 },
    });
  render(<Institutions />);
  click("Nova instituição");
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: north.name },
  });
  const [latitude, longitude] = screen.getAllByRole("spinbutton");
  fireEvent.change(latitude, { target: { value: "-6.8" } });
  fireEvent.change(longitude, { target: { value: "-38.6" } });
  click("Cadastrar instituição");
  await screen.findByRole("heading", { name: north.name });
  expect(createInstitution).toHaveBeenCalledExactlyOnceWith({
    name: north.name,
    latitude: -6.8,
    longitude: -38.6,
  });
});

test("retorna à página anterior ao excluir a última instituição da segunda página", async () => {
  vi.mocked(deleteInstitution).mockResolvedValueOnce(undefined);
  render(<Institutions />);
  await screen.findByRole("heading", { name: school.name });
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Próxima página" })
        .disabled,
    ).toBe(false),
  );
  click("Próxima página");
  await screen.findByRole("heading", { name: north.name });
  expect(listInstitutionsPage).toHaveBeenNthCalledWith(2, 1, 6);
  click("Excluir Escola Norte");
  click("Excluir instituição");
  await screen.findByRole("heading", { name: school.name });
  expect(deleteInstitution).toHaveBeenCalledExactlyOnceWith(north.id);
  expect(listInstitutionsPage).toHaveBeenLastCalledWith(0, 6);
});
