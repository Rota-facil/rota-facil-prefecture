import { toast } from "sonner";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { createStorage } from "./storage.test-support";

vi.mock("@/config/env", () => ({
  env: { WEB_BASE_URL: "https://api.example.test" },
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

export function mockHttp() {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "localStorage",
      createStorage({ access_token: "token-ficticio" }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    vi.mocked(toast.error).mockClear();
  });

  function expectRequest(path: string, method = "GET", body?: unknown) {
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expectRequestAt(0, path, method, body);
  }

  function expectRequestAt(
    index: number,
    path: string,
    method = "GET",
    body?: unknown,
  ) {
    expect(fetchMock.mock.calls[index]).toBeDefined();
    const [url, options] = fetchMock.mock.calls[index];
    expect(url).toBe(`https://api.example.test${path}`);
    expect(options?.method ?? "GET").toBe(method);
    expect(new Headers(options?.headers).get("Authorization")).toBe(
      "Bearer token-ficticio",
    );
    if (body !== undefined) {
      expect(new Headers(options?.headers).get("Content-Type")).toBe(
        "application/json",
      );
      expect(JSON.parse(String(options?.body))).toEqual(body);
    }
  }

  return {
    fetchMock,
    expectRequest,
    expectRequestAt,
    toastError: vi.mocked(toast.error),
  };
}
