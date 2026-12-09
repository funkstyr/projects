import { describe, expect, it } from "vitest";

import { getMyShipsQueryKey } from "../gen/@tanstack/react-query.gen";
import { getMyAgent, getMyShips, getStatus } from "../gen/sdk.gen";
import {
  apiErrorCode,
  apiErrorMessage,
  apiErrorStatus,
  configureSpaceTraders,
  isSpaceTradersQueryKey,
  SpaceTradersApiError,
} from "./configure";
import type { ConfigureOptions } from "./configure";

// An empty fleet page: what GET /my/ships answers before any ship is bought.
const NO_SHIPS = { data: [], meta: { total: 0, page: 1, limit: 10 } };

// GET / as the spec has it, with nothing in its lists.
const STATUS = {
  status: "SpaceTraders is currently online.",
  version: "v2.3.0",
  resetDate: "2026-12-06",
  description: "SpaceTraders",
  stats: { agents: 1, ships: 2, systems: 3, waypoints: 4 },
  leaderboards: { mostCredits: [], mostSubmittedCharts: [] },
  serverResets: { next: "2026-12-20T00:00:00.000Z", frequency: "fortnightly" },
  announcements: [],
  links: [],
};

// The bodies the fakes answer with.
type FakeBody = typeof NO_SHIPS | typeof STATUS;

function recordingFetch(body: FakeBody = NO_SHIPS) {
  const requests: Array<Request> = [];

  const fake: typeof fetch = (input) => {
    requests.push(new Request(input));

    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  };

  return { requests, fake };
}

describe("configureSpaceTraders", () => {
  it("sends Authorization only when a token is set", async () => {
    const { requests, fake } = recordingFetch();
    let token: string | undefined = "abc";
    configureSpaceTraders({ getToken: () => token, fetch: fake });

    await getMyShips();
    token = undefined;
    await getMyShips();

    expect(requests[0]?.headers.get("authorization")).toBe("Bearer abc");
    expect(requests[1]?.headers.has("authorization")).toBe(false);
  });

  it("calls the v2 base URL", async () => {
    const { requests, fake } = recordingFetch();
    configureSpaceTraders({ getToken: () => "abc", fetch: fake });

    await getMyShips();

    expect(requests[0]?.url).toBe("https://api.spacetraders.io/v2/my/ships");
  });

  it("public reads work with no token", async () => {
    const { requests, fake } = recordingFetch(STATUS);
    configureSpaceTraders({ getToken: () => undefined, fetch: fake });

    await getStatus();

    expect(requests[0]?.url).toBe("https://api.spacetraders.io/v2/");
    expect(requests[0]?.headers.has("authorization")).toBe(false);
  });
});

describe("apiErrorMessage", () => {
  it("reads the SpaceTraders error body", () => {
    expect(apiErrorMessage({ error: { message: "Ship is not docked", code: 4214 } })).toBe(
      "Ship is not docked",
    );
  });

  it("falls back to an Error message", () => {
    expect(apiErrorMessage(new Error("boom"))).toBe("boom");
  });

  it("falls back to a generic message", () => {
    expect(apiErrorMessage(undefined)).toBe("Something went wrong talking to SpaceTraders.");
  });
});

describe("apiErrorCode", () => {
  it("reads the SpaceTraders error code", () => {
    expect(apiErrorCode({ error: { message: "x", code: 4214 } })).toBe(4214);
  });

  it("does not mistake an HTTP status for a game code", () => {
    expect(apiErrorCode({ status: 429 })).toBeUndefined();
    expect(apiErrorCode(undefined)).toBeUndefined();
  });
});

describe("isSpaceTradersQueryKey", () => {
  it("accepts generated SpaceTraders keys", () => {
    expect(isSpaceTradersQueryKey(getMyShipsQueryKey())).toBe(true);
  });

  it("rejects other keys", () => {
    expect(isSpaceTradersQueryKey(["lobby"])).toBe(false);
  });
});

describe("apiErrorStatus", () => {
  it("reads the attached HTTP status", () => {
    expect(apiErrorStatus({ error: { code: 4100 }, status: 401 })).toBe(401);
    expect(apiErrorStatus({ error: { code: 401 } })).toBeUndefined();
    expect(apiErrorStatus(undefined)).toBeUndefined();
  });
});

type Thrown = Parameters<typeof apiErrorStatus>[0];

async function failing(
  response: () => Response,
  onUnauthorized?: (request: Request) => void,
): Promise<Thrown> {
  const fake: typeof fetch = () => Promise.resolve(response());

  const options: ConfigureOptions = { getToken: () => "agent-token", fetch: fake };

  if (onUnauthorized !== undefined) {
    options.onUnauthorized = onUnauthorized;
  }

  configureSpaceTraders(options);

  let thrown: Thrown;

  await expect(getMyAgent()).rejects.toSatisfy((error) => {
    thrown = error;

    return true;
  });

  return thrown;
}

// message is a number only to test an unreadable body.
type ResponseBody = {
  error: { code: number; message: string | number; data?: Record<string, string> };
};

function jsonResponse(status: number, body: ResponseBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("response validation", () => {
  it("a 200 body that breaks the spec throws an Error naming the field, with no HTTP status", async () => {
    const agent = {
      accountId: "a",
      symbol: "PRJ",
      headquarters: "X1-DG43-A1",
      startingFaction: "COSMIC",
      shipCount: 2,
    };

    const error = await failing(
      () =>
        new Response(JSON.stringify({ data: agent }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(SpaceTradersApiError);
    expect(apiErrorMessage(error)).toBe(
      'SpaceTraders sent a response this app can\'t read (data.credits: Invalid key: Expected "credits" but received undefined).',
    );
    expect(apiErrorStatus(error)).toBeUndefined();
  });
});

describe("error interceptor", () => {
  const recorded = "Failed to parse token. Token is missing or empty.";
  const body = { error: { code: 4100, message: recorded } };

  it("throws an Error carrying the API message, status and code", async () => {
    const error = await failing(() =>
      jsonResponse(404, { error: { code: 404, message: "Agent not found." } }),
    );

    expect(error).toBeInstanceOf(SpaceTradersApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error instanceof Error && error.message).toBe("Agent not found.");
    expect(apiErrorStatus(error)).toBe(404);
    expect(apiErrorCode(error)).toBe(404);
  });

  it("attaches the HTTP status to a JSON error body", async () => {
    const error = await failing(() => jsonResponse(401, body));

    expect(apiErrorStatus(error)).toBe(401);
    expect(apiErrorCode(error)).toBe(4100);
    expect(apiErrorMessage(error)).toBe(recorded);
  });

  it("wraps a non-JSON body with its status and text", async () => {
    const error = await failing(() => new Response("Bad Gateway", { status: 502 }));

    expect(apiErrorStatus(error)).toBe(502);
    expect(apiErrorCode(error)).toBeUndefined();
    expect(apiErrorMessage(error)).toBe("Bad Gateway");
  });

  it("a gateway's HTML page becomes the generic message", async () => {
    const page = "<html><body><h1>502 Bad Gateway</h1></body></html>";
    const error = await failing(() => new Response(page, { status: 502 }));

    expect(apiErrorStatus(error)).toBe(502);
    expect(apiErrorMessage(error)).toBe("Something went wrong talking to SpaceTraders.");
  });

  it("a long text body becomes the generic message", async () => {
    const error = await failing(() => new Response("x".repeat(201), { status: 503 }));

    expect(apiErrorMessage(error)).toBe("Something went wrong talking to SpaceTraders.");
  });

  it("registers once however often it is configured", async () => {
    await failing(() => jsonResponse(401, body));
    const error = await failing(() => jsonResponse(401, body));

    expect(error).toMatchObject({ status: 401, code: 4100, message: recorded, data: undefined });
  });

  it("keeps the body's error data", async () => {
    const data = { shipSymbol: "S-1" };
    const error = await failing(() => jsonResponse(400, { error: { ...body.error, data } }));

    expect(error).toMatchObject({ status: 400, data });
  });

  it("an unreadable body still throws with the status", async () => {
    const error = await failing(() => jsonResponse(500, { error: { code: 1, message: 2 } }));

    expect(apiErrorStatus(error)).toBe(500);
    expect(apiErrorMessage(error)).toBe("Something went wrong talking to SpaceTraders.");
  });

  it("reports a 401 with the request that drew it", async () => {
    const unauthorized: Array<string | null> = [];

    await failing(
      () => jsonResponse(401, body),
      (request) => unauthorized.push(request.headers.get("authorization")),
    );

    expect(unauthorized).toEqual(["Bearer agent-token"]);
  });

  it("does not report other failures as unauthorized", async () => {
    const unauthorized: Array<Request> = [];

    await failing(
      () => jsonResponse(400, { error: { code: 4214, message: "Ship is not docked" } }),
      (request) => unauthorized.push(request),
    );

    expect(unauthorized).toEqual([]);
  });
});
