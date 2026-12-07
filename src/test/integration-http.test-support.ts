import { afterEach, beforeEach, expect, vi } from "vitest";

type Respond = () => Response | Promise<Response>;

export function integrationHttp() {
  const requests: Request[] = [];
  const multipartBodies = new WeakMap<Request, FormData>();
  const unexpected: string[] = [];
  const handlers = new Map<string, Respond>();

  beforeEach(() => {
    localStorage.setItem("access_token", "token-integracao");
    vi.stubGlobal("matchMedia", () => new EventTarget());
    vi.stubGlobal(
      "fetch",
      async (input: RequestInfo | URL, init?: RequestInit) => {
        // Node's Request doesn't serialize jsdom's FormData. Retain the
        // original body at the fetch boundary for multipart assertions.
        const body = init?.body;
        const multipart = body instanceof FormData ? body : undefined;
        const request = new Request(
          input,
          multipart ? { ...init, body: undefined } : init,
        );
        if (multipart) multipartBodies.set(request, multipart);
        requests.push(request);
        const url = new URL(request.url);
        const key = `${request.method} ${url.pathname}${url.search}`;
        const respond = handlers.get(key);
        if (url.origin === "https://api.example.test" && respond)
          return respond();
        unexpected.push(`${request.method} ${request.url}`);
        return Response.json(
          { message: "Requisição inesperada" },
          { status: 500 },
        );
      },
    );
  });

  afterEach(() => {
    handlers.clear();
    requests.length = 0;
    localStorage.clear();
    vi.unstubAllGlobals();
    expect(unexpected.splice(0)).toEqual([]);
  });

  return {
    multipartBody: (request: Request) => multipartBodies.get(request),
    respond(method: string, path: string, handler: Respond) {
      handlers.set(`${method} ${path}`, handler);
    },
    requests(method: string, path: string) {
      return requests.filter(
        (request) =>
          request.method === method &&
          request.url === `https://api.example.test${path}`,
      );
    },
  };
}

export function routeResponse(name: string, id: string) {
  return {
    id,
    name,
    shift: "MORNING",
    going: "07:10:00",
    goingFinish: "08:00:00",
    return_: "12:30:00",
    returnFinish: "13:20:00",
    daysOfWeek: ["MONDAY"],
    institutions: [],
    boardPoints: [],
    vehicles: [{ id: "veiculo-1", plate: "ABC1D23" }],
  };
}
