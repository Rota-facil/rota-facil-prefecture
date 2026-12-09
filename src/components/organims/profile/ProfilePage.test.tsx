// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { UserContext } from "@/context/UserContext";
import {
  getCurrentUserPhoto,
  updateCurrentUser,
  uploadCurrentUserPhoto,
} from "@/service/ProfileService";
import { deferred } from "@/test/deferred.test-support";
import type { UserEntity } from "@/types/entites/UserEntity";
import ProfilePage from "./ProfilePage";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/service/ProfileService", () => ({
  getCurrentUserPhoto: vi.fn(),
  updateCurrentUser: vi.fn(),
  uploadCurrentUserPhoto: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

test("valida o arquivo e só tenta enviar a foto depois de atualizar os dados", async () => {
  const user: UserEntity = {
    id: "usuario-1",
    name: "Ana Silva",
    email: "ana@example.test",
    cpf: "12345678900",
    role: "ADMIN",
    prefecture: { id: "prefeitura-1", name: "Aurora" },
  };
  const pending = deferred<UserEntity>();
  vi.mocked(getCurrentUserPhoto).mockResolvedValueOnce(null);
  vi.mocked(updateCurrentUser).mockReturnValueOnce(pending.promise);
  vi.mocked(uploadCurrentUserPhoto).mockRejectedValueOnce(
    new Error("Falha no upload"),
  );
  const createObjectURL = vi.fn(() => "blob:perfil");
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = createObjectURL;
    },
  );
  const { container } = render(
    <UserContext.Provider value={{ user, loading: false, error: null }}>
      <ProfilePage />
    </UserContext.Provider>,
  );
  expect(await screen.findByText("A")).toBeTruthy();
  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("Seletor de foto ausente");
  fireEvent.change(input, {
    target: { files: [new File(["x"], "perfil.txt", { type: "text/plain" })] },
  });
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(
    "Selecione uma imagem para sua foto de perfil.",
  );
  expect(createObjectURL).not.toHaveBeenCalled();

  const photo = new File(["foto"], "perfil.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [photo] } });
  expect(createObjectURL).toHaveBeenCalledExactlyOnceWith(photo);
  fireEvent.change(screen.getByLabelText("Nome completo"), {
    target: { value: "Ana Lima" },
  });
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "lima@example.test" },
  });
  fireEvent.change(screen.getByLabelText("CPF"), {
    target: { value: "123.456.789-00" },
  });
  const save = screen.getByRole<HTMLButtonElement>("button", {
    name: "Salvar alterações",
  });
  fireEvent.click(save);
  expect(save.disabled).toBe(true);
  expect(updateCurrentUser).toHaveBeenCalledExactlyOnceWith({
    name: "Ana Lima",
    email: "lima@example.test",
    cpf: "123.456.789-00",
  });
  expect(uploadCurrentUserPhoto).not.toHaveBeenCalled();
  await act(async () =>
    pending.resolve({ ...user, name: "Ana Lima", email: "lima@example.test" }),
  );
  expect(uploadCurrentUserPhoto).toHaveBeenCalledExactlyOnceWith(photo);
  expect(toast.success).not.toHaveBeenCalled();
  await waitFor(() => expect(save.disabled).toBe(false));
});
