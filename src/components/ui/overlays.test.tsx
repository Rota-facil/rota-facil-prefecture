// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import * as dialog from "./dialog";
import * as menu from "./dropdown-menu";
import * as select from "./select";
import * as sheet from "./sheet";
import * as tooltip from "./tooltip";

afterEach(cleanup);

function MenuExample({ onExport }: { onExport: () => void }) {
  const [archived, setArchived] = useState(false);
  const [order, setOrder] = useState("name");
  return (
    <menu.DropdownMenu>
      <menu.DropdownMenuTrigger>Ações da lista</menu.DropdownMenuTrigger>
      <menu.DropdownMenuContent>
        <menu.DropdownMenuGroup>
          <menu.DropdownMenuLabel>Exibição</menu.DropdownMenuLabel>
          <menu.DropdownMenuCheckboxItem
            checked={archived}
            onCheckedChange={setArchived}
            closeOnClick={false}
          >
            Incluir arquivados
          </menu.DropdownMenuCheckboxItem>
          <menu.DropdownMenuRadioGroup value={order} onValueChange={setOrder}>
            <menu.DropdownMenuRadioItem value="name" closeOnClick={false}>
              Nome
            </menu.DropdownMenuRadioItem>
            <menu.DropdownMenuRadioItem value="status" closeOnClick={false}>
              Status
            </menu.DropdownMenuRadioItem>
          </menu.DropdownMenuRadioGroup>
        </menu.DropdownMenuGroup>
        <menu.DropdownMenuSeparator />
        <menu.DropdownMenuSub>
          <menu.DropdownMenuSubTrigger>Exportar</menu.DropdownMenuSubTrigger>
          <menu.DropdownMenuSubContent>
            <menu.DropdownMenuItem onClick={onExport}>
              CSV{" "}
              <menu.DropdownMenuShortcut aria-hidden="true">
                C
              </menu.DropdownMenuShortcut>
            </menu.DropdownMenuItem>
          </menu.DropdownMenuSubContent>
        </menu.DropdownMenuSub>
        <menu.DropdownMenuItem variant="destructive" disabled>
          Excluir
        </menu.DropdownMenuItem>
      </menu.DropdownMenuContent>
    </menu.DropdownMenu>
  );
}

test("altera filtros do menu e exporta a lista pelo submenu", async () => {
  const onExport = vi.fn();
  render(<MenuExample onExport={onExport} />);
  const trigger = screen.getByRole("button", { name: "Ações da lista" });
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(trigger);
  const popup = await screen.findByRole("menu");
  const archived = within(popup).getByRole("menuitemcheckbox", {
    name: "Incluir arquivados",
  });
  expect(archived.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(archived);
  expect(archived.getAttribute("aria-checked")).toBe("true");
  const status = within(popup).getByRole("menuitemradio", { name: "Status" });
  fireEvent.click(status);
  expect(status.getAttribute("aria-checked")).toBe("true");
  expect(
    within(popup)
      .getByRole("menuitemradio", { name: "Nome" })
      .getAttribute("aria-checked"),
  ).toBe("false");
  expect(
    within(popup)
      .getByRole("menuitem", { name: "Excluir" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  const exportTrigger = within(popup).getByRole("menuitem", {
    name: "Exportar",
  });
  act(() => exportTrigger.focus());
  fireEvent.keyDown(exportTrigger, { key: "ArrowRight" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "CSV" }));
  expect(onExport).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
});

test("mostra a opção inicial, ignora opção desabilitada e aplica a seleção", async () => {
  const onValueChange = vi.fn();
  render(
    <select.Select
      defaultValue="morning"
      items={{ morning: "Manhã", afternoon: "Tarde", night: "Noite" }}
      onValueChange={onValueChange}
    >
      <select.SelectTrigger aria-label="Turno" size="sm">
        <select.SelectValue />
      </select.SelectTrigger>
      <select.SelectContent alignItemWithTrigger={false}>
        <select.SelectGroup>
          <select.SelectLabel>Turnos disponíveis</select.SelectLabel>
          <select.SelectItem value="morning">Manhã</select.SelectItem>
          <select.SelectItem value="afternoon">Tarde</select.SelectItem>
          <select.SelectSeparator />
          <select.SelectItem value="night" disabled>
            Noite
          </select.SelectItem>
        </select.SelectGroup>
      </select.SelectContent>
    </select.Select>,
  );
  const trigger = screen.getByRole("combobox", { name: "Turno" });
  expect(trigger.textContent).toBe("Manhã");
  fireEvent.click(trigger);
  const list = await screen.findByRole("listbox");
  expect(
    within(list)
      .getByRole("option", { name: "Manhã" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  const night = within(list).getByRole("option", { name: "Noite" });
  expect(night.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(night);
  expect(onValueChange).not.toHaveBeenCalled();
  const afternoon = within(list).getByRole("option", { name: "Tarde" });
  fireEvent.pointerDown(afternoon, { pointerType: "mouse" });
  fireEvent.click(afternoon);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(trigger.textContent).toBe("Tarde");
  expect(onValueChange).toHaveBeenCalledTimes(1);
  expect(onValueChange.mock.calls[0][0]).toBe("afternoon");
});

test("fecha o diálogo via Escape, botão do rodapé e botão do cabeçalho", async () => {
  render(
    <dialog.Dialog>
      <dialog.DialogTrigger>Revisar</dialog.DialogTrigger>
      <dialog.DialogContent>
        <dialog.DialogHeader>
          <dialog.DialogTitle>Revisão da rota</dialog.DialogTitle>
          <dialog.DialogDescription>
            Confira os dados da rota.
          </dialog.DialogDescription>
        </dialog.DialogHeader>
        <dialog.DialogFooter showCloseButton>
          <dialog.DialogClose>Voltar</dialog.DialogClose>
        </dialog.DialogFooter>
      </dialog.DialogContent>
    </dialog.Dialog>,
  );
  const trigger = screen.getByRole("button", { name: "Revisar" });
  for (const close of [
    () =>
      fireEvent.keyDown(document.activeElement ?? document.body, {
        key: "Escape",
      }),
    () => fireEvent.click(screen.getByRole("button", { name: "Voltar" })),
    () => fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]),
    () => fireEvent.click(screen.getAllByRole("button", { name: "Close" })[1]),
  ]) {
    act(() => trigger.focus());
    fireEvent.click(trigger);
    const popup = await screen.findByRole("dialog", {
      name: "Revisão da rota",
      description: "Confira os dados da rota.",
    });
    expect(within(popup).getByRole("button", { name: "Voltar" })).toBeTruthy();
    close();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  }
});

test.each([true, false])(
  "fecha o painel lateral e respeita a opção de botão padrão %s",
  async (showCloseButton) => {
    render(
      <sheet.Sheet>
        <sheet.SheetTrigger>Abrir filtros</sheet.SheetTrigger>
        <sheet.SheetContent side="left" showCloseButton={showCloseButton}>
          <sheet.SheetHeader>
            <sheet.SheetTitle>Filtros</sheet.SheetTitle>
            <sheet.SheetDescription>
              Escolha os filtros da lista.
            </sheet.SheetDescription>
          </sheet.SheetHeader>
          <sheet.SheetFooter>
            <sheet.SheetClose>Aplicar</sheet.SheetClose>
          </sheet.SheetFooter>
        </sheet.SheetContent>
      </sheet.Sheet>,
    );
    const trigger = screen.getByRole("button", { name: "Abrir filtros" });
    act(() => trigger.focus());
    fireEvent.click(trigger);
    const popup = await screen.findByRole("dialog", {
      name: "Filtros",
      description: "Escolha os filtros da lista.",
    });
    expect(popup.getAttribute("data-side")).toBe("left");
    const close = within(popup).queryByRole("button", { name: "Close" });
    expect(Boolean(close)).toBe(showCloseButton);
    fireEvent.click(
      close ?? within(popup).getByRole("button", { name: "Aplicar" }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  },
);

test("exibe ajuda ao focar o botão e dispensa a dica com Escape", async () => {
  render(
    <tooltip.TooltipProvider>
      <tooltip.Tooltip>
        <tooltip.TooltipTrigger type="button">
          Ajuda da lista
        </tooltip.TooltipTrigger>
        <tooltip.TooltipContent>
          Use os filtros para refinar a lista.
        </tooltip.TooltipContent>
      </tooltip.Tooltip>
    </tooltip.TooltipProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Ajuda da lista" });
  act(() => trigger.focus());
  expect(
    (await screen.findByText("Use os filtros para refinar a lista."))
      .textContent,
  ).toBe("Use os filtros para refinar a lista.");
  fireEvent.keyDown(trigger, { key: "Escape" });
  await waitFor(() =>
    expect(
      screen.queryByText("Use os filtros para refinar a lista."),
    ).toBeNull(),
  );
});
