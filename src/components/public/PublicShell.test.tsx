// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  ApplicationEntryLink,
  PlatformPreview,
  PUBLIC_ACCESS_TOKEN_STORAGE_KEY,
  PublicFooter,
  PublicHeader,
} from "./PublicShell";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

test("oferece navegação pública, login, adesão, acompanhamento e privacidade", () => {
  render(
    <>
      <PublicHeader />
      <PlatformPreview />
      <PublicFooter />
      <ApplicationEntryLink>Começar adesão</ApplicationEntryLink>
    </>,
  );
  const header = within(screen.getByRole("banner"));
  const footer = within(screen.getByRole("contentinfo"));
  expect(
    header.getByRole("link", { name: "Entrar" }).getAttribute("href"),
  ).toBe("/login");
  expect(
    header.getByRole("link", { name: "Solicitar adesão" }).getAttribute("href"),
  ).toBe("/join");
  expect(
    footer
      .getByRole("link", { name: "Política de privacidade" })
      .getAttribute("href"),
  ).toBe("/privacy");
  expect(
    footer
      .getByRole("link", { name: "Acompanhar solicitação" })
      .getAttribute("href"),
  ).toBe("/join/track");
  expect(
    screen.getByRole("link", { name: "Começar adesão" }).getAttribute("href"),
  ).toBe("/join");
  expect(screen.getByText("Visão operacional")).toBeTruthy();
});

test("retoma o acompanhamento pelo rodapé ou pelo CTA com o token codificado", () => {
  localStorage.setItem(PUBLIC_ACCESS_TOKEN_STORAGE_KEY, "fixture+/=");
  render(
    <>
      <PublicFooter />
      <ApplicationEntryLink>Começar adesão</ApplicationEntryLink>
    </>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Acompanhar solicitação" }));
  fireEvent.click(screen.getByRole("link", { name: "Começar adesão" }));
  expect(router.push.mock.calls).toEqual([
    ["/join/track?public_access_token=fixture%2B%2F%3D"],
    ["/join/track?public_access_token=fixture%2B%2F%3D"],
  ]);
});
