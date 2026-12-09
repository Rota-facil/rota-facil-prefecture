// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { deferred } from "@/test/deferred.test-support";
import type { RouteEntity } from "../../../types/entites/RouteEntity";
import CreateTripModal from "./CreateTripModal";

const route: RouteEntity = {
  id: "rota-1",
  name: "Linha da Escola",
  code: "R-0001",
  shift: "MORNING",
  going: "07:10",
  return_: "12:30",
  goingFinish: "08:00",
  returnFinish: "13:20",
  daysOfWeek: ["MONDAY"],
  institutions: [],
  boardPoints: [],
  vehicles: [{ id: "veiculo-1", label: "ABC1D23" }],
  status: "ACTIVE",
  updatedAtLabel: "Cadastrada",
};

test("oferece a rota disponível e impede escolher veículo ou criar a viagem antes da seleção", () => {
  const html = renderToStaticMarkup(
    <CreateTripModal routes={[route]} onClose={vi.fn()} onCreate={vi.fn()} />,
  );

  expect(html).toContain("Rota");
  expect(html).toContain("Veículo associado");
  expect(html).toContain('<option value="rota-1">Linha da Escola</option>');
  expect(html).toContain("Selecione primeiro uma rota");
  expect(html).not.toContain("ABC1D23");
  expect(html).toMatch(
    /<select[^>]*disabled=""[^>]*><option[^>]*>Selecione primeiro uma rota/,
  );
  expect(html).toMatch(
    /<button(?=[^>]*type="submit")(?=[^>]*disabled="")[^>]*>Criar viagem/,
  );
});

afterEach(cleanup);

test("envia rota e veículo uma vez durante a criação e fecha ao concluir", async () => {
  const pending = deferred<boolean>();
  const onCreate = vi.fn(() => pending.promise);
  const onClose = vi.fn();
  render(
    <CreateTripModal routes={[route]} onClose={onClose} onCreate={onCreate} />,
  );

  fireEvent.change(screen.getByRole("combobox", { name: "Rota" }), {
    target: { value: route.id },
  });
  const submit = screen.getByRole<HTMLButtonElement>("button", {
    name: "Criar viagem",
  });
  expect(submit.disabled).toBe(true);
  fireEvent.change(
    screen.getByRole("combobox", { name: "Veículo associado" }),
    { target: { value: "veiculo-1" } },
  );
  fireEvent.change(screen.getByLabelText(/Nome da viagem/), {
    target: { value: "  Linha Centro  " },
  });
  fireEvent.click(submit);

  expect(submit.disabled).toBe(true);
  expect(submit.textContent).toBe("Criando...");
  if (!submit.form)
    throw new Error("O formulário de viagem não foi renderizado");
  fireEvent.submit(submit.form);
  expect(onCreate).toHaveBeenCalledExactlyOnceWith({
    routeId: route.id,
    vehicleId: "veiculo-1",
    name: "Linha Centro",
  });
  expect(onClose).not.toHaveBeenCalled();

  await act(async () => pending.resolve(true));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("mantém o modal aberto e permite tentar novamente quando a criação falha", async () => {
  const pending = deferred<boolean>();
  const onCreate = vi.fn(() => pending.promise);
  const onClose = vi.fn();
  render(
    <CreateTripModal routes={[route]} onClose={onClose} onCreate={onCreate} />,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Rota" }), {
    target: { value: route.id },
  });
  fireEvent.change(
    screen.getByRole("combobox", { name: "Veículo associado" }),
    { target: { value: "veiculo-1" } },
  );
  const submit = screen.getByRole<HTMLButtonElement>("button", {
    name: "Criar viagem",
  });
  fireEvent.click(submit);
  await act(async () => pending.resolve(false));

  expect(onClose).not.toHaveBeenCalled();
  expect(submit.disabled).toBe(false);
  expect(onCreate).toHaveBeenCalledExactlyOnceWith({
    routeId: route.id,
    vehicleId: "veiculo-1",
    name: undefined,
  });
});
