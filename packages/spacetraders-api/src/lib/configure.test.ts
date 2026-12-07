import { describe, expect, it } from "vitest";

import { getMyShipsQueryKey } from "../gen/@tanstack/react-query.gen";
import { getMyAgent, getMyShips, getStatus } from "../gen/sdk.gen";
import {
  apiErrorCode,
  apiErrorMessage,
  apiErrorStatus,
  configureSpaceTraders,
  isSpaceTradersQueryKey,
} from "./configure";

function recordingFetch() {
  const requests: Array<Request> = [];

  const fake: typeof fetch = (input) => {
    requests.push(new Request(input));

    return Promise.resolve(
      new Response(JSON.stringify({ data: [] }), {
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
    const { requests, fake } = recordingFetch();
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

type ErrorBody = { error: { code: number; message: string } };

type Thrown = Parameters<typeof apiErrorStatus>[0];

async function failing(response: () => Response): Promise<Thrown> {
  const fake: typeof fetch = () => Promise.resolve(response());
  configureSpaceTraders({ getToken: () => undefined, fetch: fake });

  let thrown: Thrown;

  await expect(getMyAgent()).rejects.toSatisfy((error) => {
    thrown = error;

    return true;
  });

  return thrown;
}

function jsonResponse(status: number, body: ErrorBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("error interceptor", () => {
  const recorded = "Failed to parse token. Token is missing or empty.";
  const body = { error: { code: 4100, message: recorded } };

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

  it("registers once however often it is configured", async () => {
    await failing(() => jsonResponse(401, body));
    const error = await failing(() => jsonResponse(401, body));

    expect(error).toEqual({ ...body, status: 401 });
  });
});
