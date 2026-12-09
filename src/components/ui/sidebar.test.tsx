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
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as sidebar from "./sidebar";

let viewport: EventTarget;
beforeEach(() => {
  viewport = new EventTarget();
  vi.stubGlobal("matchMedia", () => viewport);
  vi.stubGlobal("innerWidth", 1024);
});
afterEach(() => {
  cleanup();
  // biome-ignore lint/suspicious/noDocumentCookie: Clear the sidebar preference after each test.
  document.cookie = "sidebar_state=; path=/; max-age=0";
  vi.unstubAllGlobals();
});

function SearchableSidebar() {
  const { state } = sidebar.useSidebar();
  const [search, setSearch] = useState("");
  const [pinned, setPinned] = useState(false);
  return (
    <sidebar.Sidebar
      aria-label="Navegação de teste"
      collapsible="icon"
      variant="floating"
    >
      <sidebar.SidebarHeader>
        <sidebar.SidebarInput
          aria-label="Buscar destinos"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <output aria-label="Estado do menu">{state}</output>
      </sidebar.SidebarHeader>
      <sidebar.SidebarSeparator />
      <sidebar.SidebarContent>
        <sidebar.SidebarGroup>
          <sidebar.SidebarGroupLabel render={<h2>Operação</h2>}>
            Operação
          </sidebar.SidebarGroupLabel>
          <sidebar.SidebarGroupAction
            aria-label="Nova rota"
            onClick={() => setPinned(true)}
          />
          <sidebar.SidebarGroupContent>
            <sidebar.SidebarMenu>
              <sidebar.SidebarMenuItem>
                <sidebar.SidebarMenuButton isActive tooltip="Abrir rotas">
                  Rotas
                </sidebar.SidebarMenuButton>
                <sidebar.SidebarMenuAction
                  showOnHover
                  aria-label="Fixar rotas"
                  aria-pressed={pinned}
                  onClick={() => setPinned(!pinned)}
                />
                {pinned && (
                  <sidebar.SidebarMenuBadge>Fixada</sidebar.SidebarMenuBadge>
                )}
                <sidebar.SidebarMenuSub>
                  {["Ativas", "Arquivadas"]
                    .filter((name) =>
                      name.toLowerCase().includes(search.toLowerCase()),
                    )
                    .map((name) => (
                      <sidebar.SidebarMenuSubItem key={name}>
                        <sidebar.SidebarMenuSubButton
                          href={
                            name === "Ativas"
                              ? "/routes"
                              : "/routes?status=archived"
                          }
                          isActive={name === "Ativas"}
                        >
                          {name}
                        </sidebar.SidebarMenuSubButton>
                      </sidebar.SidebarMenuSubItem>
                    ))}
                </sidebar.SidebarMenuSub>
              </sidebar.SidebarMenuItem>
            </sidebar.SidebarMenu>
          </sidebar.SidebarGroupContent>
        </sidebar.SidebarGroup>
      </sidebar.SidebarContent>
    </sidebar.Sidebar>
  );
}

test("respeita o estado controlado e mantém as ações e destinos do menu", async () => {
  const onOpenChange = vi.fn();
  function tree(open: boolean) {
    return (
      <sidebar.SidebarProvider open={open} onOpenChange={onOpenChange}>
        <SearchableSidebar />
        <sidebar.SidebarInset>
          <sidebar.SidebarRail />
        </sidebar.SidebarInset>
      </sidebar.SidebarProvider>
    );
  }
  const { rerender } = render(tree(true));
  expect(screen.getByRole("heading", { name: "Operação" })).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Ativas" }).getAttribute("data-active"),
  ).not.toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar destinos" }), {
    target: { value: "arquivadas" },
  });
  expect(screen.queryByRole("link", { name: "Ativas" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Arquivadas" }).getAttribute("href"),
  ).toBe("/routes?status=archived");
  fireEvent.click(screen.getByRole("button", { name: "Nova rota" }));
  expect(screen.getByText("Fixada")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Fixar rotas" }));
  expect(screen.queryByText("Fixada")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
  expect(onOpenChange.mock.calls).toEqual([[false]]);
  expect(
    screen.getByRole("status", { name: "Estado do menu" }).textContent,
  ).toBe("expanded");

  rerender(tree(false));
  expect(
    screen.getByRole("status", { name: "Estado do menu" }).textContent,
  ).toBe("collapsed");
  act(() => screen.getByRole("button", { name: "Rotas" }).focus());
  expect(await screen.findByText("Abrir rotas")).toBeTruthy();
  fireEvent.keyDown(window, { key: "b", metaKey: true });
  expect(onOpenChange.mock.calls).toEqual([[false], [true]]);
});

test("muda para o painel móvel ao cruzar o breakpoint e o fecha com Escape", async () => {
  render(
    <sidebar.SidebarProvider>
      <sidebar.Sidebar aria-label="Navegação">
        <nav>
          <a href="/routes">Rotas</a>
        </nav>
      </sidebar.Sidebar>
      <sidebar.SidebarTrigger />
    </sidebar.SidebarProvider>,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  vi.stubGlobal("innerWidth", 767);
  act(() => viewport.dispatchEvent(new Event("change")));
  const trigger = screen.getByRole("button", { name: "Toggle Sidebar" });
  act(() => trigger.focus());
  fireEvent.click(trigger);
  const popup = await screen.findByRole("dialog", { name: "Sidebar" });
  expect(
    within(popup).getByRole("link", { name: "Rotas" }).getAttribute("href"),
  ).toBe("/routes");
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("mostra placeholders de carregamento antes dos destinos, com e sem ícone", () => {
  function tree(loading: boolean) {
    return (
      <sidebar.SidebarProvider>
        <sidebar.Sidebar collapsible="none" aria-busy={loading}>
          <nav aria-label="Atalhos">
            {loading ? (
              <>
                <sidebar.SidebarMenuSkeleton
                  aria-label="Carregando primeiro atalho"
                  showIcon
                />
                <sidebar.SidebarMenuSkeleton aria-label="Carregando segundo atalho" />
              </>
            ) : (
              <a href="/routes">Rotas</a>
            )}
          </nav>
        </sidebar.Sidebar>
      </sidebar.SidebarProvider>
    );
  }
  const { rerender } = render(tree(true));
  const nav = within(screen.getByRole("navigation", { name: "Atalhos" }));
  expect(nav.queryByRole("link")).toBeNull();
  const first = nav.getByLabelText("Carregando primeiro atalho");
  const second = nav.getByLabelText("Carregando segundo atalho");
  expect(
    first.querySelector('[data-sidebar="menu-skeleton-icon"]'),
  ).not.toBeNull();
  expect(
    second.querySelector('[data-sidebar="menu-skeleton-icon"]'),
  ).toBeNull();
  rerender(tree(false));
  expect(nav.getByRole("link", { name: "Rotas" }).getAttribute("href")).toBe(
    "/routes",
  );
  expect(nav.queryByLabelText("Carregando primeiro atalho")).toBeNull();
});
