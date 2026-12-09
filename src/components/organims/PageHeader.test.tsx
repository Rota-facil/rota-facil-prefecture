// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { usePathname } from "next/navigation";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { UserContext } from "@/context/UserContext";
import { listMyNotifications } from "@/service/NotificationService";
import { deferred } from "@/test/deferred.test-support";
import { NotificationType } from "@/types/enums/NotificationType";
import { Priority } from "@/types/enums/Priority";
import { RecipientType } from "@/types/enums/RecipientType";
import { TargetType } from "@/types/enums/TargetType";
import PageHeader from "./PageHeader";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("@/service/NotificationService", () => ({
  listMyNotifications: vi.fn(),
}));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => new EventTarget());
  vi.stubGlobal("innerWidth", 1024);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function renderHeader() {
  render(
    <UserContext.Provider value={{ user: null, loading: false, error: null }}>
      <SidebarProvider>
        <PageHeader />
      </SidebarProvider>
    </UserContext.Provider>,
  );
  const trigger = screen.getByRole("button", { name: "Abrir notificações" });
  fireEvent.click(trigger);
  return trigger;
}

test("mostra avisos recentes e fecha a lista por Escape, clique externo e botão", async () => {
  vi.mocked(usePathname).mockReturnValue("/trips");
  const pending = deferred<Awaited<ReturnType<typeof listMyNotifications>>>();
  vi.mocked(listMyNotifications).mockReturnValueOnce(pending.promise);
  const trigger = renderHeader();
  expect(screen.getByText("Viagens")).toBeTruthy();
  expect(listMyNotifications).toHaveBeenCalledExactlyOnceWith(0, 4);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(screen.queryByText("Nenhuma notificação recente")).toBeNull();

  await act(async () =>
    pending.resolve({
      content: [
        {
          id: "aviso-1",
          recipientId: "pref-1",
          recipientType: RecipientType.PREFECTURE,
          notificationType: NotificationType.TRIP_CANCELLED,
          title: "Cancelamento",
          message: "A Linha Norte foi cancelada.",
          targetType: TargetType.TRIP,
          targetId: "viagem-2",
          priority: Priority.HIGH,
          read: false,
          createdAt: new Date(),
        },
      ],
      page: { number: 0, size: 4, totalElements: 1, totalPages: 1 },
    }),
  );
  const dialog = within(screen.getByRole("dialog", { name: "Notificações" }));
  expect(dialog.getByText("A Linha Norte foi cancelada.")).toBeTruthy();
  expect(dialog.getByText("1 notificação(ões) recente(s)")).toBeTruthy();
  expect(trigger.textContent).toBe("1");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(trigger);
  fireEvent.mouseDown(screen.getByText("Painel"));
  expect(screen.queryByRole("dialog", { name: "Notificações" })).toBeNull();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "Fechar notificações" }));
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

test("usa o título padrão e informa quando não há avisos", async () => {
  vi.mocked(usePathname).mockReturnValue("/profile/editar");
  vi.mocked(listMyNotifications).mockResolvedValueOnce({
    content: [],
    page: { number: 0, size: 4, totalElements: 0, totalPages: 0 },
  });
  const trigger = renderHeader();
  expect(screen.getByText("Rota Fácil")).toBeTruthy();
  expect(await screen.findByText("Nenhuma notificação recente")).toBeTruthy();
  expect(trigger.textContent).toBe("");
});
