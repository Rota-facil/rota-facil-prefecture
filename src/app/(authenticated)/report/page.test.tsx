// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { downloadReport } from "@/service/ReportService";
import { deferred } from "@/test/deferred.test-support";
import ReportPage from "./page";

vi.mock("@/service/ReportService", () => ({ downloadReport: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

test("recusa datas ausentes ou invertidas e envia o período para o relatório escolhido", async () => {
  const pending = deferred<void>();
  vi.mocked(downloadReport).mockReturnValueOnce(pending.promise);
  render(<ReportPage />);
  const start = screen.getByLabelText("Data inicial");
  const end = screen.getByLabelText("Data final");
  const [presence, cancelled] = screen.getAllByRole<HTMLButtonElement>(
    "button",
    { name: "Baixar PDF" },
  );

  fireEvent.change(start, { target: { value: "" } });
  fireEvent.click(presence);
  expect(toast.error).toHaveBeenLastCalledWith(
    "Informe as datas inicial e final.",
  );
  fireEvent.change(start, { target: { value: "2026-07-04" } });
  fireEvent.change(end, { target: { value: "2026-07-03" } });
  fireEvent.click(presence);
  expect(toast.error).toHaveBeenLastCalledWith(
    "A data inicial não pode ser posterior à data final.",
  );
  expect(downloadReport).not.toHaveBeenCalled();

  fireEvent.change(end, { target: { value: "2026-07-30" } });
  fireEvent.click(cancelled);
  expect(downloadReport).toHaveBeenCalledExactlyOnceWith(
    "cancelled-trips",
    "2026-07-04",
    "2026-07-30",
  );
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Gerando PDF..." })
      .disabled,
  ).toBe(true);
  expect(presence.disabled).toBe(false);
  await act(async () => pending.resolve());
  expect(toast.success).toHaveBeenCalledExactlyOnceWith(
    "Relatório gerado com sucesso.",
  );
  expect(cancelled.disabled).toBe(false);
});
