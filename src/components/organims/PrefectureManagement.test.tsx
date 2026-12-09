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
import { UserContext } from "@/context/UserContext";
import { listAudits } from "@/service/AuditService";
import {
  deleteManagedPrefecture,
  evaluatePrefectureApplication,
  getPrefectureApplication,
  getPrefectureApplicationDocuments,
  getPrefectureOverview,
  listManagedPrefectures,
  listPrefectureApplications,
  type PrefectureOverview,
} from "@/service/PrefectureApplicationService";
import { deferred } from "@/test/deferred.test-support";
import type { UserEntity } from "@/types/entites/UserEntity";
import type { PrefectureApplicationDetails } from "@/types/PrefectureApplication";
import PrefectureApplicationDetailsPage from "./prefecture-applications/PrefectureApplicationDetailsPage";
import PrefectureApplicationsPage from "./prefecture-applications/PrefectureApplicationsPage";
import SuperuserDashboard from "./superuser/SuperuserDashboard";
import SuperuserPrefectureDetailsPage from "./superuser/SuperuserPrefectureDetailsPage";
import SuperuserPrefecturesPage from "./superuser/SuperuserPrefecturesPage";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/service/AuditService", () => ({ listAudits: vi.fn() }));
vi.mock("@/service/PrefectureApplicationService", () => ({
  deleteManagedPrefecture: vi.fn(),
  evaluatePrefectureApplication: vi.fn(),
  getPrefectureApplication: vi.fn(),
  getPrefectureApplicationDocuments: vi.fn(),
  getPrefectureOverview: vi.fn(),
  listManagedPrefectures: vi.fn(),
  listPrefectureApplications: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const detail: PrefectureApplicationDetails = {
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
const aurora = {
  id: "prefeitura-1",
  name: "Aurora",
  uf: "CE",
  region: "Nordeste",
};
const sul = { id: "prefeitura-2", name: "Vale Verde", uf: "RS", region: "Sul" };

function applicationList(...content: PrefectureApplicationDetails[]) {
  return {
    content,
    page: { number: 0, size: 10, totalPages: 1, totalElements: content.length },
  };
}

function applicationDetails(role: UserEntity["role"], loading = false) {
  const user = {
    id: "usuario-1",
    name: "Ana Silva",
    role,
    email: "ana@example.test",
    cpf: "000.000.000-00",
    prefecture: aurora,
  };
  return (
    <UserContext.Provider value={{ user, loading, error: null }}>
      <PrefectureApplicationDetailsPage applicationId={detail.id} />
    </UserContext.Provider>
  );
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

test("bloqueia a consulta de adesão enquanto a sessão carrega e para o administrador", () => {
  const { rerender } = render(applicationDetails("ADMIN", true));
  expect(getPrefectureApplication).not.toHaveBeenCalled();
  rerender(applicationDetails("ADMIN"));
  expect(screen.getByRole("heading", { name: "Acesso restrito" })).toBeTruthy();
  expect(getPrefectureApplication).not.toHaveBeenCalled();
  expect(getPrefectureApplicationDocuments).not.toHaveBeenCalled();
});

test("exige motivo para rejeitar uma solicitação e mantém os anexos após a avaliação", async () => {
  vi.mocked(getPrefectureApplication).mockResolvedValueOnce(detail);
  vi.mocked(getPrefectureApplicationDocuments).mockResolvedValueOnce([
    {
      id: "doc-1",
      url: "https://example.test/oficio.pdf",
      originalFilename: "oficio.pdf",
      fileCategory: "PDF",
      createdAt: "",
    },
  ]);
  vi.mocked(evaluatePrefectureApplication)
    .mockResolvedValueOnce({
      ...detail,
      status: "REJECTED",
      rejectionReason: "Assinatura ausente",
    })
    .mockResolvedValueOnce({ ...detail, status: "APPROVED" });
  render(applicationDetails("SUPERUSER"));
  expect(
    (await screen.findByRole("link", { name: "oficio.pdf" })).getAttribute(
      "href",
    ),
  ).toBe("https://example.test/oficio.pdf");
  click("Avaliar solicitação");
  click("Rejeitada");
  const save = screen.getByRole<HTMLButtonElement>("button", {
    name: "Salvar avaliação",
  });
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByPlaceholderText("Justificativa obrigatória"), {
    target: { value: "Assinatura ausente" },
  });
  fireEvent.click(save);
  expect(await screen.findByText("Assinatura ausente")).toBeTruthy();
  expect(evaluatePrefectureApplication).toHaveBeenCalledExactlyOnceWith(
    detail.id,
    "REJECTED",
    "Assinatura ausente",
  );
  expect(screen.getByRole("link", { name: "oficio.pdf" })).toBeTruthy();
  click("Alterar avaliação");
  click("Aprovada");
  click("Salvar avaliação");
  expect(
    await screen.findByText("Nenhum motivo de rejeição foi registrado."),
  ).toBeTruthy();
  expect(evaluatePrefectureApplication).toHaveBeenNthCalledWith(
    2,
    detail.id,
    "APPROVED",
    undefined,
  );
  expect(toast.success).toHaveBeenCalledTimes(2);
});

test("combina busca e status ao consultar solicitações e apresenta o estado vazio", async () => {
  vi.mocked(listPrefectureApplications)
    .mockResolvedValueOnce(applicationList(detail))
    .mockResolvedValueOnce(applicationList({ ...detail, status: "APPROVED" }))
    .mockResolvedValueOnce(applicationList());
  render(<PrefectureApplicationsPage />);
  const link = await screen.findByRole("link", { name: "Ver detalhes" });
  expect(link.getAttribute("href")).toBe("/prefecture-applications/solic-1");
  click("Aprovadas");
  expect(await screen.findByText("Aprovada")).toBeTruthy();
  expect(listPrefectureApplications).toHaveBeenNthCalledWith(2, {
    status: "APPROVED",
    search: "",
  });
  const search = screen.getByPlaceholderText("Buscar prefeitura ou CNPJ");
  fireEvent.change(search, { target: { value: "Vale" } });
  fireEvent.keyDown(search, { key: "Enter" });
  expect(
    await screen.findByText("Nenhuma solicitação encontrada"),
  ).toBeTruthy();
  expect(listPrefectureApplications).toHaveBeenNthCalledWith(3, {
    status: "APPROVED",
    search: "Vale",
  });
});

test("filtra prefeituras por região e remove apenas o município confirmado", async () => {
  vi.mocked(listManagedPrefectures).mockResolvedValueOnce([aurora, sul]);
  const confirm = vi
    .spyOn(window, "confirm")
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true);
  const pending = deferred<void>();
  vi.mocked(deleteManagedPrefecture).mockReturnValueOnce(pending.promise);
  render(<SuperuserPrefecturesPage />);
  await screen.findByRole("heading", { name: "Aurora" });
  const search = screen.getByPlaceholderText<HTMLInputElement>(
    "Buscar prefeitura, UF ou região",
  );
  expect(search.value).toBe("");
  fireEvent.change(search, { target: { value: "  SUL  " } });
  expect(screen.queryByRole("heading", { name: "Aurora" })).toBeNull();
  expect(
    screen.getByRole("link", { name: /Vale Verde/ }).getAttribute("href"),
  ).toBe("/superuser/prefectures/prefeitura-2");

  click("Remover prefeitura");
  expect(deleteManagedPrefecture).not.toHaveBeenCalled();
  click("Remover prefeitura");
  expect(confirm).toHaveBeenLastCalledWith(
    "Deseja realmente remover Vale Verde da rede de prefeituras conectadas?",
  );
  expect(deleteManagedPrefecture).toHaveBeenCalledExactlyOnceWith(sul.id);
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Remover prefeitura",
    }).disabled,
  ).toBe(true);
  await act(async () => pending.resolve());
  expect(screen.getByText("Nenhuma prefeitura encontrada.")).toBeTruthy();
  fireEvent.change(search, { target: { value: "" } });
  expect(screen.getByRole("heading", { name: "Aurora" })).toBeTruthy();
});

test("exibe indicadores da prefeitura e mantém o link de retorno em caso de falha", async () => {
  const overview: PrefectureOverview = {
    ...aurora,
    activeUsers: 81,
    activeStudents: 70,
    activeDrivers: 11,
    activeVehicles: 8,
    activeRoutes: 6,
    activeTrips: 4,
    activeInstitutions: 16,
    activeBoardPoints: 32,
  };
  vi.mocked(getPrefectureOverview)
    .mockResolvedValueOnce(overview)
    .mockRejectedValueOnce(new Error("Sem acesso à prefeitura"));
  const { unmount } = render(
    <SuperuserPrefectureDetailsPage prefectureId={aurora.id} />,
  );
  expect(await screen.findByRole("heading", { name: "Aurora" })).toBeTruthy();
  expect(screen.getByText("32")).toBeTruthy();
  expect(screen.getByText("16")).toBeTruthy();
  expect(getPrefectureOverview).toHaveBeenCalledExactlyOnceWith(aurora.id);
  unmount();
  render(<SuperuserPrefectureDetailsPage prefectureId={sul.id} />);
  expect(await screen.findByText("Sem acesso à prefeitura")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Voltar para prefeituras" })
      .getAttribute("href"),
  ).toBe("/superuser/prefectures");
});

test("mostra solicitações mais recentes mesmo se a auditoria estiver indisponível", async () => {
  const latest = {
    ...detail,
    id: "solic-2",
    name: "Prefeitura de Vale Verde",
    createdAt: "2026-07-16T09:00:00Z",
    status: "APPROVED" as const,
  };
  vi.mocked(listPrefectureApplications).mockResolvedValueOnce(
    applicationList(detail, latest),
  );
  vi.mocked(listManagedPrefectures).mockResolvedValueOnce([aurora, sul]);
  vi.mocked(listAudits).mockRejectedValueOnce(new Error("Indisponível"));
  render(<SuperuserDashboard />);
  expect(
    await screen.findAllByText(
      "A atividade de auditoria não pôde ser carregada agora.",
    ),
  ).toHaveLength(2);
  const links = screen.getAllByRole("link", {
    name: /Prefeitura de (Aurora|Vale Verde)/,
  });
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/prefecture-applications/solic-2",
    "/prefecture-applications/solic-1",
  ]);
  expect(listPrefectureApplications).toHaveBeenCalledExactlyOnceWith({
    size: 100,
  });
});

test("mantém a atividade de auditoria quando as duas consultas de prefeituras falham", async () => {
  vi.mocked(listPrefectureApplications).mockRejectedValueOnce(
    new Error("Adesão indisponível"),
  );
  vi.mocked(listManagedPrefectures).mockRejectedValueOnce(
    new Error("Prefeituras indisponíveis"),
  );
  vi.mocked(listAudits).mockResolvedValueOnce({
    content: [
      {
        id: "evento-1",
        userId: "admin-1",
        email: "admin@example.test",
        role: "ADMIN",
        actionTitle: "Cadastro avaliado",
        actionType: "UPDATE",
        resourceName: "PREFEITURAS",
        resourceId: "cidade",
        date: "08/12/2026, 10:00",
      },
    ],
    page: { number: 0, size: 5, totalPages: 1, totalElements: 1 },
  });
  render(<SuperuserDashboard />);
  expect(await screen.findByText("Cadastro avaliado")).toBeTruthy();
  expect(screen.getByText(/admin@example.test · 08\/12\/2026/)).toBeTruthy();
  expect(
    screen.getAllByText("Não foi possível carregar as solicitações de adesão.")
      .length,
  ).toBeGreaterThan(0);
  expect(
    screen.getAllByText("Não foi possível carregar as prefeituras conectadas.")
      .length,
  ).toBeGreaterThan(0);
  expect(
    screen.getByRole("link", { name: /Ver auditoria/ }).getAttribute("href"),
  ).toBe("/audit");
  expect(listAudits).toHaveBeenCalledExactlyOnceWith({ size: 5 });
});
