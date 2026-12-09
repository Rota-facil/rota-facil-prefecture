import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { useAuth } from "./auth/UseAuth";
import { useCurrentUser } from "./UseCurrentUser";

function AuthConsumer() {
  useAuth();
  return null;
}

function UserConsumer() {
  useCurrentUser();
  return null;
}

test("informa quando useAuth é chamado fora de AuthProvider", () => {
  expect(() => renderToStaticMarkup(<AuthConsumer />)).toThrow(
    "useAuth deve estar dentro do AuthProvider",
  );
});

test("informa quando useCurrentUser é chamado fora de UserProvider", () => {
  expect(() => renderToStaticMarkup(<UserConsumer />)).toThrow(
    "useCurrentUser deve ser usado dentro de UserProvider",
  );
});
