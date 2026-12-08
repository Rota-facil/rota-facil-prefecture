// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import PhotoPreview from "./PhotoPreview";

afterEach(cleanup);

test("amplia a foto, preserva a descrição e fecha somente fora da imagem ou por Escape", () => {
  const src = "/foto.png";
  const alt = "Foto do motorista";
  render(<PhotoPreview src={src} alt={alt} />);
  const trigger = screen.getByRole("button", {
    name: "Ampliar Foto do motorista",
  });
  expect(
    within(trigger).getByRole("img", { name: alt }).getAttribute("src"),
  ).toBe(src);

  fireEvent.click(trigger);
  const popup = screen.getByRole("dialog", { name: alt });
  expect(
    within(popup).getByRole("img", { name: alt }).getAttribute("src"),
  ).toBe(src);
  fireEvent.click(
    within(popup).getByRole("button", { name: "Imagem ampliada" }),
  );
  expect(screen.getByRole("dialog", { name: alt })).toBeTruthy();
  fireEvent.click(popup);
  expect(screen.queryByRole("dialog", { name: alt })).toBeNull();

  fireEvent.click(trigger);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: alt })).toBeNull();
});
