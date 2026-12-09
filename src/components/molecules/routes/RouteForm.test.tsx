// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { RouteEntity } from "@/types/entites/RouteEntity";
import RouteForm from "./RouteForm";

const options = {
  institutions: [
    { id: "escola-1", label: "Escola Bela" },
    { id: "escola-2", label: "Escola Aurora" },
  ],
  vehicles: [
    { id: "veiculo-1", label: "ABC1D23" },
    { id: "veiculo-2", label: "XYZ4E56" },
  ],
  boardPoints: [
    { id: "ponto-1", label: "Praça" },
    { id: "ponto-2", label: "Terminal" },
  ],
};

afterEach(cleanup);

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("envia horários, dias e vínculos selecionados ao criar uma rota", () => {
  const onSubmit = vi.fn();
  render(<RouteForm {...options} onCancel={vi.fn()} onSubmit={onSubmit} />);
  fireEvent.change(screen.getByPlaceholderText("Centro -> E.M. João Paulo"), {
    target: { value: "Linha Norte" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /Seg/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Sab" }));

  for (const entity of ["instituição", "ponto", "veículo"]) {
    click(`Adicionar ${entity}`);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: `Adicionar ${entity}`,
      }).disabled,
    ).toBe(true);
    fireEvent.click(
      screen.getAllByRole("button", { name: `Remover ${entity}` })[0],
    );
  }
  fireEvent.change(screen.getByLabelText("Horário de ida para Escola Aurora"), {
    target: { value: "07:15" },
  });
  click("Criar rota");

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    name: "Linha Norte",
    shift: "MORNING",
    going: "06:30",
    goingFinish: "07:30",
    return_: "12:00",
    returnFinish: "13:00",
    daysOfWeek: ["TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
    institutions: [
      {
        institutionId: "escola-2",
        institutionGoing: "07:15",
        institutionFinish: "12:00",
      },
    ],
    vehicles: ["veiculo-2"],
    boardPoints: [
      {
        boardPointId: "ponto-2",
        boardTimeGoing: "06:40",
        boardTimeFinish: "12:10",
      },
    ],
  });
});

test("mantém os vínculos e horários existentes na edição e permite cancelar sem salvar", () => {
  const saved: RouteEntity = {
    id: "rota-1",
    code: "R001",
    name: "Centro",
    shift: "NIGHT",
    going: "18:00",
    goingFinish: "18:45",
    return_: "22:00",
    returnFinish: "22:45",
    daysOfWeek: ["MONDAY"],
    status: "ACTIVE",
    updatedAtLabel: "Hoje",
    institutions: [
      {
        id: "escola-2",
        name: "Escola Aurora",
        institutionGoing: "18:35",
        institutionFinish: "22:10",
      },
    ],
    vehicles: [options.vehicles[1]],
    boardPoints: [
      {
        boardPointId: "ponto-2",
        name: "Terminal",
        boardTimeGoing: "18:15",
        boardTimeFinish: "22:25",
      },
    ],
  };
  const onSubmit = vi.fn();
  const onCancel = vi.fn();
  render(
    <RouteForm
      {...options}
      initialRoute={saved}
      onCancel={onCancel}
      onSubmit={onSubmit}
    />,
  );
  expect(screen.getByDisplayValue("Centro")).toBeTruthy();
  expect(screen.getByDisplayValue("18:15")).toBeTruthy();
  expect(screen.getByDisplayValue("XYZ4E56")).toBeTruthy();
  click("Cancelar");
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onSubmit).not.toHaveBeenCalled();
  click("Salvar rota");
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    name: "Centro",
    shift: "NIGHT",
    going: "18:00",
    goingFinish: "18:45",
    return_: "22:00",
    returnFinish: "22:45",
    daysOfWeek: ["MONDAY"],
    institutions: [
      {
        institutionId: "escola-2",
        institutionGoing: "18:35",
        institutionFinish: "22:10",
      },
    ],
    vehicles: ["veiculo-2"],
    boardPoints: [
      {
        boardPointId: "ponto-2",
        boardTimeGoing: "18:15",
        boardTimeFinish: "22:25",
      },
    ],
  });
});

test("substitui vínculos sem perder os horários editados e envia o turno escolhido", () => {
  const onSubmit = vi.fn();
  render(<RouteForm {...options} onCancel={vi.fn()} onSubmit={onSubmit} />);
  fireEvent.change(screen.getByPlaceholderText("Centro -> E.M. João Paulo"), {
    target: { value: "Linha noturna" },
  });
  for (const [initial, replacement] of [
    ["Matutino", "NIGHT"],
    ["Escola Bela", "escola-2"],
    ["Praça", "ponto-2"],
    ["ABC1D23", "veiculo-2"],
  ]) {
    fireEvent.change(screen.getByDisplayValue(initial), {
      target: { value: replacement },
    });
  }
  for (const [initial, replacement] of [
    ["07:30", "19:00"],
    ["13:00", "23:00"],
    ["06:40", "18:15"],
    ["12:10", "22:15"],
  ]) {
    fireEvent.change(screen.getByDisplayValue(initial), {
      target: { value: replacement },
    });
  }
  const departure = screen
    .getAllByDisplayValue("06:30")
    .find((input) => !input.hasAttribute("aria-label"));
  if (!departure) throw new Error("Horário de saída da rota indisponível");
  fireEvent.change(departure, { target: { value: "18:00" } });
  fireEvent.change(
    screen.getByLabelText("Horário de volta para Escola Aurora"),
    { target: { value: "22:00" } },
  );
  click("Criar rota");
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
    name: "Linha noturna",
    shift: "NIGHT",
    going: "18:00",
    goingFinish: "19:00",
    return_: "12:00",
    returnFinish: "23:00",
    daysOfWeek: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
    institutions: [
      {
        institutionId: "escola-2",
        institutionGoing: "06:30",
        institutionFinish: "22:00",
      },
    ],
    boardPoints: [
      {
        boardPointId: "ponto-2",
        boardTimeGoing: "18:15",
        boardTimeFinish: "22:15",
      },
    ],
    vehicles: ["veiculo-2"],
  });
});
