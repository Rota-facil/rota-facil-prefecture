import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createStorage } from "../../test/storage.test-support";
import { getToken, removeToken, saveToken } from "./TokenService";

beforeEach(() => {
  vi.stubGlobal("localStorage", createStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("grava o token na chave access_token e permite recuperá-lo", () => {
  saveToken("novo-token-ficticio");

  expect(localStorage.getItem("access_token")).toBe("novo-token-ficticio");
  expect(getToken()).toBe("novo-token-ficticio");
});

test("retorna null quando ainda não há sessão armazenada", () => {
  expect(getToken()).toBeNull();
});

test("remove o token sem apagar outros valores do armazenamento", () => {
  localStorage.setItem("preferencia", "claro");
  localStorage.setItem("access_token", "token-ficticio");
  removeToken();

  expect(getToken()).toBeNull();
  expect(localStorage.getItem("preferencia")).toBe("claro");
});
