// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { HeatMapEntity } from "@/types/entites/HeatMapEntity";
import HeatMapHistoryCard from "./HeatMapHistoryCard";

afterEach(cleanup);

test("mostra o registro salvo e encaminha seleção e exclusão separadamente", () => {
  const heatMap: HeatMapEntity = {
    id: "mapa-1",
    route: {
      id: "rota-1",
      code: "R-1",
      name: "Linha Norte",
      shift: "MORNING",
      going: "07:00",
      goingFinish: "08:00",
      return_: "12:00",
      returnFinish: "13:00",
      daysOfWeek: ["MONDAY"],
      status: "ACTIVE",
      updatedAtLabel: "Hoje",
      institutions: [],
      boardPoints: [],
      vehicles: [],
    },
    preSignedUrlHeatMap: "/mapa.png",
    createdAtLabel: "Hoje",
    pointsCount: 3,
  };
  const onSelect = vi.fn();
  const onDelete = vi.fn();
  function card(selected: boolean) {
    return (
      <HeatMapHistoryCard
        heatMap={heatMap}
        routeLabel="R-1"
        selected={selected}
        onSelect={onSelect}
        onDelete={onDelete}
      />
    );
  }
  const { rerender } = render(card(false));
  expect(
    screen
      .getByRole("img", {
        name: "Miniatura do mapa de calor da rota Linha Norte",
      })
      .getAttribute("src"),
  ).toBe("/mapa.png");
  expect(screen.getByText("Hoje")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: /3 ponto.s. considerados/ }),
  );
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(heatMap);
  expect(onDelete).not.toHaveBeenCalled();

  rerender(card(true));
  fireEvent.click(
    screen.getByRole("button", { name: "Excluir mapa de calor" }),
  );
  expect(onDelete).toHaveBeenCalledExactlyOnceWith(heatMap);
  expect(onSelect).toHaveBeenCalledTimes(1);
});
