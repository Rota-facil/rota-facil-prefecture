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
import {
  listInstitutionPhotos,
  uploadInstitutionPhoto,
} from "@/service/InstitutionPhotoService";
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
  vi.unstubAllGlobals();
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
  await act(async () => click("Salvar alterações"));
  await screen.findByRole("heading", { name: updated.name });
  expect(updateInstitution).toHaveBeenCalledExactlyOnceWith(school.id, {
    name: updated.name,
    latitude: school.latitude,
    longitude: school.longitude,
  });
  const [, closeDetails] = screen.getAllByRole("button", {
    name: "Fechar detalhes",
  });
  fireEvent.click(closeDetails);
  expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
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
  await act(async () => click("Cadastrar instituição"));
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
  await act(async () => click("Próxima página"));
  await screen.findByRole("heading", { name: north.name });
  expect(listInstitutionsPage).toHaveBeenNthCalledWith(2, 1, 6);
  await act(async () => click("Página anterior"));
  await screen.findByRole("heading", { name: school.name });
  expect(listInstitutionsPage).toHaveBeenNthCalledWith(3, 0, 6);
  await act(async () => click("Próxima página"));
  await screen.findByRole("heading", { name: north.name });
  expect(listInstitutionsPage).toHaveBeenNthCalledWith(4, 1, 6);

  click("Excluir Escola Norte");
  click("Cancelar");
  expect(deleteInstitution).not.toHaveBeenCalled();
  expect(screen.getByRole("heading", { name: north.name })).toBeTruthy();
  click("Excluir Escola Norte");
  await act(async () => click("Excluir instituição"));
  await screen.findByRole("heading", { name: school.name });
  expect(deleteInstitution).toHaveBeenCalledExactlyOnceWith(north.id);
  expect(listInstitutionsPage).toHaveBeenLastCalledWith(0, 6);
});

test.each(["create", "edit"] as const)(
  "envia a imagem da instituição após persistir o cadastro (%s)",
  async (mode) => {
    const photo = new File(["imagem"], "escola.png", { type: "image/png" });
    const url = "/escola.png";
    const objectUrl = vi.fn(() => "blob:preview");
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = objectUrl;
      },
    );
    const saved = { ...school, name: "Escola Azul" };
    const photoResponse = { id: "foto-1", url, originalFilename: photo.name };
    vi.mocked(listInstitutionsPage)
      .mockResolvedValueOnce({
        content: [school],
        page: { number: 0, size: 6, totalPages: 1, totalElements: 1 },
      })
      .mockResolvedValueOnce({
        content: [saved],
        page: { number: 0, size: 6, totalPages: 1, totalElements: 1 },
      });
    vi.mocked(uploadInstitutionPhoto).mockResolvedValueOnce(photoResponse);
    vi.mocked(createInstitution).mockResolvedValueOnce(saved);
    vi.mocked(updateInstitution).mockResolvedValueOnce(saved);
    render(<Institutions />);
    await screen.findByRole("heading", { name: school.name });
    if (mode === "create") {
      click("Nova instituição");
      const coordinates = screen.getAllByRole("spinbutton");
      fireEvent.change(coordinates[0], { target: { value: "-6.8" } });
      fireEvent.change(coordinates[1], { target: { value: "-38.6" } });
    } else {
      click("Ver detalhe");
      click("Editar");
    }

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: saved.name },
    });
    fireEvent.change(screen.getByLabelText("Selecionar imagem"), {
      target: { files: [photo] },
    });
    expect(objectUrl).toHaveBeenCalledExactlyOnceWith(photo);
    expect(screen.getByText(photo.name)).toBeTruthy();
    await act(async () =>
      click(mode === "create" ? "Cadastrar instituição" : "Salvar alterações"),
    );

    expect(
      await screen.findByRole("heading", { name: saved.name }),
    ).toBeTruthy();
    expect(uploadInstitutionPhoto).toHaveBeenCalledExactlyOnceWith(
      saved.id,
      photo,
    );
    expect(
      screen
        .getAllByRole("img", { name: "Foto da Escola Azul" })
        .some((image) => image.getAttribute("src") === url),
    ).toBe(true);
  },
);
