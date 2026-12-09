// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { listReceivedFeedbacks } from "@/service/FeedbackService";
import {
  evaluateStudentEnrollmentCertificate,
  fetchStudentEnrollmentCertificate,
  type StudentEnrollmentCertificate,
} from "@/service/StudentDocumentService";
import { listUserPhotos } from "@/service/UserPhotoService";
import { listStudents } from "@/service/UserService";
import { deferred } from "@/test/deferred.test-support";
import type { StudentEntity } from "@/types/entites/StudentEntity";
import Students from "./Students";

vi.mock("@/service/UserService", () => ({ listStudents: vi.fn() }));
vi.mock("@/service/UserPhotoService", () => ({ listUserPhotos: vi.fn() }));
vi.mock("@/service/FeedbackService", () => ({
  listReceivedFeedbacks: vi.fn(),
}));
vi.mock("@/service/StudentDocumentService", () => ({
  evaluateStudentEnrollmentCertificate: vi.fn(),
  fetchStudentEnrollmentCertificate: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { info: vi.fn() } }));

const ana: StudentEntity = {
  id: "aluno-1",
  code: "A01",
  name: "Ana Silva",
  email: "ana@example.test",
  frequency: 90,
  score: 4,
  status: "ACTIVE",
  completedTrips: 9,
  trips: 10,
};
const bruno = {
  ...ana,
  id: "aluno-2",
  code: "A02",
  name: "Bruno Lima",
  frequency: 75,
  score: 3,
};
const clara = {
  ...ana,
  id: "aluno-3",
  code: "A03",
  name: "Clara Costa",
  frequency: 74,
  score: 2.9,
  status: "INACTIVE" as const,
};
const certificate: StudentEnrollmentCertificate = {
  id: "doc-1",
  originalFilename: "matricula.pdf",
  url: "https://example.test/matricula.pdf",
  validationStatus: "ANALYSIS",
};

beforeEach(() => {
  vi.mocked(listStudents).mockImplementation(async (number, size) => ({
    content:
      number === 0
        ? [ana, bruno, clara]
        : [{ ...ana, id: "aluno-4", name: "Daniel Souza" }],
    page: { number, size, totalElements: 7, totalPages: 2 },
  }));
  vi.mocked(listUserPhotos).mockResolvedValue([]);
  vi.mocked(fetchStudentEnrollmentCertificate).mockImplementation(async (id) =>
    id === ana.id ? certificate : null,
  );
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function filter(label: string, option: string) {
  fireEvent.click(screen.getByRole("button", { name: label }));
  fireEvent.click(screen.getByRole("button", { name: option }));
}

test("filtra notas nos limites de score", async () => {
  render(<Students />);
  await screen.findByText("Ana Silva");
  const table = within(screen.getByRole("table"));

  filter("Score", "Score 4.0 a 5.0");
  expect(table.getByText("Ana Silva")).toBeTruthy();
  expect(table.queryByText("Bruno Lima")).toBeNull();
  filter("Score", "Score 3.0 a 3.9");
  expect(table.getByText("Bruno Lima")).toBeTruthy();
  expect(table.queryByText("Ana Silva")).toBeNull();
  filter("Score", "Score abaixo de 3.0");
  expect(table.getByText("Clara Costa")).toBeTruthy();
  expect(table.queryByText("Bruno Lima")).toBeNull();
});

test("combina os limites de frequência com o filtro de score", async () => {
  render(<Students />);
  await screen.findByText("Ana Silva");
  const table = within(screen.getByRole("table"));

  filter("Score", "Score 3.0 a 3.9");
  filter("Frequência", "90% ou mais");
  expect(table.queryByText("Bruno Lima")).toBeNull();
  filter("Frequência", "75% a 89%");
  expect(table.getByText("Bruno Lima")).toBeTruthy();
  filter("Score", "Todas as notas");
  filter("Frequência", "Abaixo de 75%");
  expect(table.getByText("Clara Costa")).toBeTruthy();
  expect(table.queryByText("Bruno Lima")).toBeNull();
});

test("pagina alunos usando o índice de página do backend", async () => {
  render(<Students />);
  await screen.findByText("Ana Silva");
  const table = within(screen.getByRole("table"));

  fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
  expect(await table.findByText("Daniel Souza")).toBeTruthy();
  expect(table.queryByText("Ana Silva")).toBeNull();
  expect(listStudents).toHaveBeenNthCalledWith(2, 1, 6);
});

test("aprova o comprovante selecionado e reflete o novo status na listagem", async () => {
  const pending = deferred<StudentEnrollmentCertificate>();
  vi.mocked(evaluateStudentEnrollmentCertificate).mockReturnValueOnce(
    pending.promise,
  );
  render(<Students />);
  const row = within(await screen.findByRole("row", { name: /Ana Silva/ }));
  fireEvent.click(row.getByRole("button", { name: "Ver comprovante" }));
  const modal = within(
    await screen.findByRole("dialog", { name: "Comprovante de matrícula" }),
  );
  fireEvent.click(modal.getByRole("button", { name: "matricula.pdf" }));
  expect(screen.getByTitle("matricula.pdf").getAttribute("src")).toBe(
    certificate.url,
  );
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByTitle("matricula.pdf")).toBeNull();
  fireEvent.click(modal.getByRole("button", { name: "Em análise" }));
  expect(evaluateStudentEnrollmentCertificate).not.toHaveBeenCalled();

  fireEvent.click(modal.getByRole("button", { name: "Aceitar" }));
  expect(evaluateStudentEnrollmentCertificate).toHaveBeenCalledExactlyOnceWith(
    certificate.id,
    "APPROVED",
  );
  expect(
    modal.getByRole<HTMLButtonElement>("button", { name: "Rejeitar" }).disabled,
  ).toBe(true);
  await act(async () =>
    pending.resolve({ ...certificate, validationStatus: "APPROVED" }),
  );
  fireEvent.click(modal.getByRole("button", { name: "Fechar comprovante" }));
  expect(row.getByText("Aprovado")).toBeTruthy();

  filter("Comprovante", "Aprovados");
  expect(screen.getByText("1 aluno(s) encontrado(s)")).toBeTruthy();
  expect(screen.queryByText("Bruno Lima")).toBeNull();
});

test("avisa sobre comprovante ausente e consulta os feedbacks do aluno selecionado", async () => {
  vi.mocked(listReceivedFeedbacks).mockResolvedValueOnce([
    {
      id: "fb-1",
      senderName: "Paulo",
      senderEmail: "paulo@example.test",
      note: 4,
      feedback: "Embarque pontual.",
      createdAt: "inválida",
    },
  ]);
  render(<Students />);
  const row = within(await screen.findByRole("row", { name: /Bruno Lima/ }));
  fireEvent.click(row.getByRole("button", { name: "Ver comprovante" }));
  expect(await row.findByText("Não cadastrado")).toBeTruthy();
  expect(toast.info).toHaveBeenCalledExactlyOnceWith(
    "Este aluno ainda não cadastrou um comprovante de matrícula.",
  );
  expect(
    screen.queryByRole("dialog", { name: "Comprovante de matrícula" }),
  ).toBeNull();
  fireEvent.click(row.getByRole("button", { name: "Ver feedbacks" }));
  const modal = within(
    screen.getByRole("dialog", { name: "Feedbacks de Bruno Lima" }),
  );
  expect(await modal.findByText("Embarque pontual.")).toBeTruthy();
  expect(modal.getByText(/Data indisponível/)).toBeTruthy();
  expect(listReceivedFeedbacks).toHaveBeenCalledExactlyOnceWith(bruno.id);
});
