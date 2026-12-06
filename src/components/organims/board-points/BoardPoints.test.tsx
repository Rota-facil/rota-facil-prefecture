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
  createBoardPoint,
  deleteBoardPoint,
  listBoardPoints,
  updateBoardPoint,
} from "@/service/BoardPointService";
import { listEntityPhotos } from "@/service/EntityPhotoService";
import BoardPoints from "./BoardPoints";

vi.mock("@/service/BoardPointService", () => ({
  createBoardPoint: vi.fn(),
  deleteBoardPoint: vi.fn(),
  listBoardPoints: vi.fn(),
  updateBoardPoint: vi.fn(),
}));
vi.mock("@/service/EntityPhotoService", () => ({
  listEntityPhotos: vi.fn(),
  uploadEntityPhoto: vi.fn(),
}));

const point = {
  id: "ponto-1",
  name: "Praça",
  latitude: -6.8,
  longitude: -38.6,
  routeCount: 2,
  createdAtLabel: "Hoje",
};
const second = { ...point, id: "ponto-2", name: "Terminal" };

beforeEach(() => {
  vi.mocked(listEntityPhotos).mockResolvedValue([]);
  vi.mocked(listBoardPoints).mockImplementation(async (number, size) => ({
    content: [number === 0 ? point : second],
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

test("volta à primeira página ao remover o único ponto da segunda", async () => {
  vi.mocked(deleteBoardPoint).mockResolvedValueOnce(undefined);
  render(<BoardPoints />);
  await screen.findByRole("heading", { name: "Praça" });
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Próxima página" })
        .disabled,
    ).toBe(false),
  );
  click("Próxima página");
  await screen.findByRole("heading", { name: "Terminal" });
  expect(listBoardPoints).toHaveBeenNthCalledWith(2, 1, 6);
  click("Excluir Terminal");
  click("Cancelar");
  expect(deleteBoardPoint).not.toHaveBeenCalled();
  click("Excluir Terminal");
  click("Excluir ponto");
  await screen.findByRole("heading", { name: "Praça" });
  expect(deleteBoardPoint).toHaveBeenCalledExactlyOnceWith(second.id);
  expect(listBoardPoints).toHaveBeenLastCalledWith(0, 6);
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Página anterior" })
      .disabled,
  ).toBe(true);
});

test("cadastra e edita pontos com coordenadas numéricas e nome sem espaços externos", async () => {
  const created = { ...second, name: "Mercado" };
  const updated = { ...created, name: "Mercado Central" };
  const page = { number: 0, size: 6, totalPages: 1, totalElements: 1 };
  vi.mocked(listBoardPoints)
    .mockResolvedValueOnce({ content: [], page: { ...page, totalElements: 0 } })
    .mockResolvedValueOnce({ content: [created], page })
    .mockResolvedValueOnce({ content: [updated], page });
  vi.mocked(createBoardPoint).mockResolvedValueOnce(created);
  vi.mocked(updateBoardPoint).mockResolvedValueOnce(updated);
  render(<BoardPoints />);
  await waitFor(() => expect(listBoardPoints).toHaveBeenCalledTimes(1));
  click("Novo ponto");
  fireEvent.change(screen.getByPlaceholderText("Praça Central"), {
    target: { value: " Mercado " },
  });
  fireEvent.change(screen.getByPlaceholderText("-19.9187"), {
    target: { value: "-6.8" },
  });
  fireEvent.change(screen.getByPlaceholderText("-43.9386"), {
    target: { value: "-38.6" },
  });
  click("Cadastrar ponto");
  await screen.findByRole("heading", { name: created.name });
  expect(createBoardPoint).toHaveBeenCalledExactlyOnceWith({
    name: created.name,
    latitude: -6.8,
    longitude: -38.6,
  });
  click("Ver detalhe");
  fireEvent.change(screen.getByDisplayValue(created.name), {
    target: { value: updated.name },
  });
  click("Salvar alterações");
  await screen.findByRole("heading", { name: updated.name });
  expect(updateBoardPoint).toHaveBeenCalledExactlyOnceWith(created.id, {
    name: updated.name,
    latitude: -6.8,
    longitude: -38.6,
  });
});
