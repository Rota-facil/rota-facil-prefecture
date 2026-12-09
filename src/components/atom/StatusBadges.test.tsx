import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import ApplicationStatusBadge from "../organims/prefecture-applications/ApplicationStatusBadge";
import AuditRoleBadge from "./AuditRoleBadge";
import RouteStatusBadge from "./RouteStatusBadge";
import StudentStatusBadge from "./StudentStatusBadge";

test.each([
  ["ACTIVE", "Ativa"],
  ["PAUSED", "Pausada"],
] as const)("exibe o rótulo de rota %s", (status, label) => {
  expect(renderToStaticMarkup(<RouteStatusBadge status={status} />)).toContain(
    `>${label}</span>`,
  );
});

test.each([
  ["ACTIVE", "Ativo"],
  ["INACTIVE", "Inativo"],
] as const)("exibe o rótulo de estudante %s", (status, label) => {
  expect(
    renderToStaticMarkup(<StudentStatusBadge status={status} />),
  ).toContain(`>${label}</span>`);
});

test.each([
  ["ANALYSIS", "Em análise"],
  ["APPROVED", "Aprovada"],
  ["REJECTED", "Rejeitada"],
] as const)("exibe o rótulo de solicitação %s", (status, label) => {
  expect(
    renderToStaticMarkup(<ApplicationStatusBadge status={status} />),
  ).toContain(`>${label}</span>`);
});

test.each([
  ["STUDENT", "estudante"],
  ["DRIVER", "motorista"],
  ["ADMIN", "admin"],
  ["SUPERUSER", "superuser"],
  ["PREFECTURE", "prefeitura"],
  ["OUTRO_PAPEL", "outro_papel"],
] as const)("exibe o rótulo do papel de auditoria %s", (role, label) => {
  expect(renderToStaticMarkup(<AuditRoleBadge role={role} />)).toContain(
    `>${label}</span>`,
  );
});
