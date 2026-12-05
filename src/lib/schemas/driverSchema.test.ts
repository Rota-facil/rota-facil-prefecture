import { describe, expect, test } from "vitest";
import { driverCreateSchema, driverSchema } from "./driverSchema";

const validDriver = {
  name: "Marina Silva",
  cpf: "123.456.789-00",
  email: "marina@example.com",
};

const shortNameMessage = "Nome deve ter ao menos 3 caracteres";
const invalidCpfMessage = "CPF inválido (ex: 123.456.789-00)";
const invalidEmailMessage = "E-mail inválido";

describe("cadastro de motorista", () => {
  test("aceita o cadastro e preserva nome, CPF e e-mail válidos", () => {
    expect(driverCreateSchema.safeParse(validDriver)).toEqual({
      success: true,
      data: validDriver,
    });
  });

  test("remove veículo e senha quando enviados como campos extras", () => {
    const result = driverCreateSchema.safeParse({
      ...validDriver,
      vehicleId: "veiculo-1",
      password: "senha-sintetica",
    });

    expect(result).toEqual({ success: true, data: validDriver });
  });
});

describe("edição de motorista", () => {
  test("aceita a edição sem veículo", () => {
    expect(driverSchema.safeParse(validDriver)).toEqual({
      success: true,
      data: validDriver,
    });
  });

  test.each(["veiculo-1", ""])("preserva vehicleId %j", (vehicleId) => {
    const driver = { ...validDriver, vehicleId };

    expect(driverSchema.safeParse(driver)).toEqual({
      success: true,
      data: driver,
    });
  });

  test.each([123, null])("rejeita vehicleId %j", (vehicleId) => {
    const result = driverSchema.safeParse({ ...validDriver, vehicleId });

    expect(result.error?.issues.map((issue) => issue.path)).toEqual([
      ["vehicleId"],
    ]);
  });

  test("remove a senha extra e preserva o veículo informado", () => {
    const driver = { ...validDriver, vehicleId: "veiculo-1" };
    const result = driverSchema.safeParse({
      ...driver,
      password: "senha-sintetica",
    });

    expect(result).toEqual({ success: true, data: driver });
  });
});

describe.each([
  { operation: "no cadastro", schema: driverCreateSchema },
  { operation: "na edição", schema: driverSchema },
])("validação dos campos de motorista $operation", ({ schema }) => {
  test("aceita nome com três caracteres", () => {
    const driver = { ...validDriver, name: "Ana" };

    expect(schema.safeParse(driver)).toEqual({ success: true, data: driver });
  });

  test.each([
    ["nome com dois caracteres", "name", "An", shortNameMessage],
    ["nome vazio", "name", "", shortNameMessage],
    ["CPF sem máscara", "cpf", "12345678900", invalidCpfMessage],
    [
      "CPF com separadores incorretos",
      "cpf",
      "123-456-789.00",
      invalidCpfMessage,
    ],
    ["CPF com letras", "cpf", "123.456.78A-00", invalidCpfMessage],
    ["CPF com dígito faltando", "cpf", "123.456.789-0", invalidCpfMessage],
    ["CPF com dígito a mais", "cpf", "123.456.789-000", invalidCpfMessage],
    ["e-mail sem arroba", "email", "marina.example.com", invalidEmailMessage],
    ["e-mail sem domínio", "email", "marina@", invalidEmailMessage],
    ["e-mail vazio", "email", "", invalidEmailMessage],
  ])("rejeita %s com a mensagem esperada", (_label, field, value, message) => {
    const result = schema.safeParse({ ...validDriver, [field]: value });

    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: [field], message }),
    ]);
  });

  test.each(["name", "cpf", "email"] as const)(
    "rejeita a ausência de %s",
    (field) => {
      const driver: Partial<typeof validDriver> = { ...validDriver };
      delete driver[field];

      const result = schema.safeParse(driver);

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        [field],
      ]);
    },
  );

  test.each([
    ["name", 123],
    ["cpf", 12345678900],
  ])("rejeita %s numérico", (field, value) => {
    const result = schema.safeParse({ ...validDriver, [field]: value });

    expect(result.error?.issues.map((issue) => issue.path)).toEqual([[field]]);
  });

  test("retorna os três erros quando nome, CPF e e-mail são inválidos", () => {
    const result = schema.safeParse({
      name: "An",
      cpf: "123",
      email: "marina",
    });

    expect(result.error?.issues).toHaveLength(3);
    expect(result.error?.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ["name"],
          message: shortNameMessage,
        }),
        expect.objectContaining({
          path: ["cpf"],
          message: invalidCpfMessage,
        }),
        expect.objectContaining({
          path: ["email"],
          message: invalidEmailMessage,
        }),
      ]),
    );
  });
});
