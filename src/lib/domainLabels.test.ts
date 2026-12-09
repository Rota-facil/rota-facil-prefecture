import { expect, test } from "vitest";
import { formatDocumentStatus } from "./documentStatus";
import { formatVehicleType } from "./vehicleType";

test.each([
  ["BUS", "Ônibus"],
  ["CAR", "Carro"],
  ["VAN", "Van"],
  ["MINIBUS", "MINIBUS"],
  ["", "Tipo não informado"],
  [null, "Tipo não informado"],
  [undefined, "Tipo não informado"],
] as const)("formata o tipo de veículo %j", (type, label) => {
  expect(formatVehicleType(type)).toBe(label);
});

test.each([
  ["APPROVED", "Docs: Em dia"],
  ["REJECTED", "Docs: Rejeitada"],
  ["ANALYSIS", "Docs: Em análise"],
  [null, "Docs: Em análise"],
  [undefined, "Docs: Em análise"],
] as const)("formata o status do documento %j", (status, label) => {
  expect(formatDocumentStatus(status).label).toBe(label);
});
