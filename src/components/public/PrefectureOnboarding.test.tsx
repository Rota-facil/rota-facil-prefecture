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
import {
  activateInvitation,
  createPrefectureApplication,
  getPrefectureApplicationDocuments,
  getPublicApplication,
  validateInvitation,
} from "@/service/PrefectureApplicationService";
import { deferred } from "@/test/deferred.test-support";
import type { PrefectureApplicationDetails } from "@/types/PrefectureApplication";
import ActivateAccountPage from "./ActivateAccountPage";
import JoinApplicationPage from "./JoinApplicationPage";
import LandingPage from "./LandingPage";
import { PUBLIC_ACCESS_TOKEN_STORAGE_KEY } from "./PublicShell";
import TrackApplicationPage from "./TrackApplicationPage";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/service/PrefectureApplicationService", () => ({
  activateInvitation: vi.fn(),
  createPrefectureApplication: vi.fn(),
  getPrefectureApplicationDocuments: vi.fn(),
  getPublicApplication: vi.fn(),
  validateInvitation: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.useRealTimers();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>("button", { name });
}

test("envia o cadastro revisado e somente os anexos válidos após o consentimento", async () => {
  const pending =
    deferred<Awaited<ReturnType<typeof createPrefectureApplication>>>();
  vi.mocked(createPrefectureApplication)
    .mockRejectedValueOnce(new Error("Envio indisponível"))
    .mockReturnValueOnce(pending.promise);
  render(<JoinApplicationPage />);
  expect(button("Continuar").disabled).toBe(true);
  fill("Nome da prefeitura", "Prefeitura de Aurora");
  fill("Município", "Aurora");
  fill("Estado", "CE");
  fill("Região", "NORTH_EAST");
  fill("Código IBGE (opcional)", "2301703");
  fill("CNPJ", "12345678000190");
  fill("Telefone institucional", "8533334444");
  fill("E-mail institucional", "contato@example.test");
  fireEvent.click(button("Continuar"));

  expect(button("Continuar").disabled).toBe(true);
  fill("Nome completo", "Ana Silva");
  fill("Cargo", "Secretária");
  fill("Telefone", "85991234567");
  fill("CPF", "12345678900");
  fill("E-mail profissional", "ana@example.test");
  fireEvent.click(button("Continuar"));

  expect(button("Continuar").disabled).toBe(true);
  const valid = new File(["documento"], "oficio.pdf", {
    type: "application/pdf",
  });
  const invalid = new File(["rascunho"], "oficio.txt", { type: "text/plain" });
  const removable = new File(["rascunho"], "rascunho.png", {
    type: "image/png",
  });
  fireEvent.change(screen.getByLabelText(/Selecione os documentos/), {
    target: { files: [valid, invalid, removable] },
  });
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(
    "oficio.txt: use PDF, JPG ou PNG de até 10 MB.",
  );
  fireEvent.click(button("Remover rascunho.png"));
  fireEvent.click(button("Continuar"));

  expect(screen.getByText("Aurora - CE")).toBeTruthy();
  expect(screen.getByText("oficio.pdf")).toBeTruthy();
  expect(screen.queryByText("rascunho.png")).toBeNull();
  expect(button("Enviar solicitação").disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox", { name: /Li e concordo/ }));
  fireEvent.click(button("Enviar solicitação"));
  expect(await screen.findByText("Envio indisponível")).toBeTruthy();
  expect(push).not.toHaveBeenCalled();

  fireEvent.click(button("Enviar solicitação"));
  expect(button("Enviando...").disabled).toBe(true);
  expect(createPrefectureApplication).toHaveBeenNthCalledWith(
    2,
    {
      prefectureName: "Prefeitura de Aurora",
      municipality: "Aurora",
      state: "CE",
      region: "NORTH_EAST",
      ibgeCode: "2301703",
      cnpj: "12.345.678/0001-90",
      institutionalEmail: "contato@example.test",
      institutionalPhone: "(85) 3333-4444",
      responsibleName: "Ana Silva",
      responsibleRole: "Secretária",
      responsibleCpf: "123.456.789-00",
      responsibleEmail: "ana@example.test",
      responsiblePhone: "(85) 99123-4567",
      privacyAccepted: true,
    },
    [valid],
  );
  await act(async () =>
    pending.resolve({ id: "solic-1", publicAccessToken: "publico+1" }),
  );
  expect(localStorage.getItem(PUBLIC_ACCESS_TOKEN_STORAGE_KEY)).toBe(
    "publico+1",
  );
  expect(push).toHaveBeenCalledExactlyOnceWith(
    "/join/track?public_access_token=publico%2B1",
  );
});

const application: PrefectureApplicationDetails = {
  id: "solic-1",
  name: "Prefeitura de Aurora",
  municipality: "Aurora",
  state: "CE",
  region: "NORTH_EAST",
  institutionalEmail: "contato@example.test",
  institutionalPhone: "8533334444",
  responsibleName: "Ana Silva",
  responsibleEmail: "ana@example.test",
  responsiblePhone: "85991234567",
  status: "ANALYSIS",
  createdAt: "2026-07-15T09:00:00Z",
  updatedAt: "",
};

test("prioriza o token da URL e para de consultar após aprovação", async () => {
  vi.useFakeTimers();
  history.replaceState(
    null,
    "",
    "/join/track?public_access_token=novo%2Btoken",
  );
  localStorage.setItem(PUBLIC_ACCESS_TOKEN_STORAGE_KEY, "antigo");
  vi.mocked(getPublicApplication)
    .mockResolvedValueOnce(application)
    .mockResolvedValueOnce({ ...application, status: "APPROVED" });
  vi.mocked(getPrefectureApplicationDocuments)
    .mockResolvedValueOnce([
      {
        id: "doc-1",
        url: "https://example.test/oficio.pdf",
        originalFilename: "oficio.pdf",
        fileCategory: "PDF",
        createdAt: "",
      },
    ])
    .mockRejectedValueOnce(new Error("Falha nos documentos"));
  render(<TrackApplicationPage />);
  await act(async () => {});
  expect(getPublicApplication).toHaveBeenCalledExactlyOnceWith("novo+token");
  expect(localStorage.getItem(PUBLIC_ACCESS_TOKEN_STORAGE_KEY)).toBe(
    "novo+token",
  );
  expect(screen.getByText("Sua solicitação está em análise")).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /oficio.pdf/ }).getAttribute("href"),
  ).toBe("https://example.test/oficio.pdf");

  await act(() => vi.advanceTimersByTimeAsync(29_999));
  expect(getPublicApplication).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByText("Sua solicitação foi aprovada")).toBeTruthy();
  expect(
    screen.getByText(
      "Não foi possível carregar os documentos desta solicitação.",
    ),
  ).toBeTruthy();
  expect(getPrefectureApplicationDocuments).toHaveBeenNthCalledWith(
    2,
    "solic-1",
  );
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(getPublicApplication).toHaveBeenCalledTimes(2);
});

test("permite corrigir o token e apresenta o motivo da rejeição", async () => {
  vi.mocked(getPublicApplication)
    .mockRejectedValueOnce(new Error("Token inválido"))
    .mockResolvedValueOnce({
      ...application,
      status: "REJECTED",
      rejectionReason: "Ofício sem assinatura",
    });
  vi.mocked(getPrefectureApplicationDocuments).mockResolvedValueOnce([]);
  render(<TrackApplicationPage />);
  expect(button("Consultar").disabled).toBe(true);
  fill("Token de acesso público", "inválido");
  fireEvent.click(button("Consultar"));
  expect(await screen.findByText("Token inválido")).toBeTruthy();
  expect(getPrefectureApplicationDocuments).not.toHaveBeenCalled();
  fill("Token de acesso público", "  token-correto  ");
  fireEvent.click(button("Consultar"));
  expect(await screen.findByText("Ofício sem assinatura")).toBeTruthy();
  expect(
    await screen.findByText(
      "Nenhum documento encontrado para esta solicitação.",
    ),
  ).toBeTruthy();
  expect(getPublicApplication).toHaveBeenNthCalledWith(2, "token-correto");
});

test("valida o convite, exige oito caracteres e abre o login após ativação", async () => {
  history.replaceState(null, "", "/activate?token=convite-1");
  vi.mocked(validateInvitation)
    .mockRejectedValueOnce(new Error("Convite expirado"))
    .mockResolvedValueOnce({
      prefectureName: "Prefeitura de Aurora",
      email: "ana@example.test",
    });
  vi.mocked(activateInvitation).mockResolvedValueOnce({ accessToken: "teste" });
  render(<ActivateAccountPage />);
  expect(await screen.findByText("Convite expirado")).toBeTruthy();
  expect(validateInvitation).toHaveBeenCalledExactlyOnceWith("convite-1");
  fill("Token do convite", "convite-2");
  fireEvent.click(button("Validar convite"));
  expect(await screen.findByText("ana@example.test")).toBeTruthy();
  fill("Nova senha", "1234567");
  expect(button("Confirmar ativação").disabled).toBe(true);
  fill("Nova senha", "12345678");
  fireEvent.click(button("Confirmar ativação"));
  expect(
    await screen.findByRole("heading", { name: "Conta ativada" }),
  ).toBeTruthy();
  expect(activateInvitation).toHaveBeenCalledExactlyOnceWith(
    "convite-2",
    "12345678",
  );
  expect(
    screen.getByRole("link", { name: "Ir para o login" }).getAttribute("href"),
  ).toBe("/login");
});

test("retoma a solicitação existente pelos links públicos de adesão e acompanhamento", () => {
  render(<LandingPage />);
  const entry = screen.getByRole("link", {
    name: "Quero conhecer para meu município",
  });
  const track = screen.getByRole("link", { name: "Acompanhar solicitação" });
  expect(entry.getAttribute("href")).toBe("/join");
  expect(track.getAttribute("href")).toBe("/join/track");
  localStorage.setItem(PUBLIC_ACCESS_TOKEN_STORAGE_KEY, "publico+1");
  fireEvent.click(entry);
  fireEvent.click(track);
  expect(push.mock.calls).toEqual(
    Array.from({ length: 2 }, () => [
      "/join/track?public_access_token=publico%2B1",
    ]),
  );
});
