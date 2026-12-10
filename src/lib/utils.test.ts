import { expect, test } from "vitest";
import { cn } from "./utils";

test("combina classes condicionais e mantém a última utilidade conflitante", () => {
  expect(
    cn(
      "px-2 text-sm",
      ["font-bold", false],
      { hidden: false, block: true },
      "px-4",
    ),
  ).toBe("text-sm font-bold block px-4");
});

test("retorna uma classe vazia quando não há opções ativas", () => {
  expect(cn(undefined, null, false, { hidden: false })).toBe("");
});
