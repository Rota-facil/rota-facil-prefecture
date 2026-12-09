import { expect, test } from "vitest";
import { mockHttp } from "../../test/http.test-support";
import { login } from "./loginService";

const { fetchMock } = mockHttp();
const credentials = { email: "ana@example.test", password: "senha-ficticia" };

test("envia as credenciais em JSON e devolve a resposta do login", async () => {
  const session = { accessToken: "token-ficticio" };
  fetchMock.mockResolvedValueOnce(Response.json(session));

  await expect(login(credentials)).resolves.toEqual(session);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    "https://api.example.test/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    },
  );
});

test("rejeita credenciais recusadas com a mensagem do backend", async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ message: "Senha incorreta" }, { status: 401 }),
  );

  await expect(login(credentials)).rejects.toThrow(
    new Error("Senha incorreta"),
  );
});
