import { describe, expect, it } from "vitest";

import { getMyShipsQueryKey } from "../gen/@tanstack/react-query.gen";
import { getMyShips, getStatus } from "../gen/sdk.gen";
import {
  apiErrorCode,
  apiErrorMessage,
  configureSpaceTraders,
  isSpaceTradersQueryKey,
} from "./configure";

function recordingFetch() {
  const requests: Array<Request> = [];

  const fake = ((input: Request) => {
    requests.push(input);

    return Promise.resolve(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  }) as unknown as typeof fetch;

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

  it("falls back to an HTTP status", () => {
    expect(apiErrorCode({ status: 429 })).toBe(429);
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
