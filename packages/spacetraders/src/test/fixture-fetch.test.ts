import { describe, expect, it } from "vitest";

import { fixtureFetch, loadFixture } from "./fixture-fetch";
import type { Fixture } from "./fixture-fetch";

const agent: Fixture = [
  { method: "GET", path: "/my/agent", status: 200, body: { data: { symbol: "A" } } },
];

describe("fixtureFetch", () => {
  it("serves the recorded body and status", async () => {
    const res = await fixtureFetch(agent)("https://api.spacetraders.io/v2/my/agent");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { symbol: "A" } });
  });

  it("throws naming the unmatched request", async () => {
    const fetcher = fixtureFetch(agent);

    await expect(
      Promise.resolve().then(() =>
        fetcher("https://api.spacetraders.io/v2/my/ships?page=1", { method: "POST" }),
      ),
    ).rejects.toThrow("No fixture for POST /my/ships?page=1");
  });

  it("a later scenario overrides an earlier one for the same request", async () => {
    const wiped: Fixture = [
      { method: "GET", path: "/my/agent", status: 401, body: { error: { code: 401 } } },
    ];

    const res = await fixtureFetch(agent, wiped)("https://api.spacetraders.io/v2/my/agent");

    expect(res.status).toBe(401);
  });

  it("replays a recorded scenario loaded from disk", async () => {
    const res = await fixtureFetch(loadFixture("error-401"))(
      "https://api.spacetraders.io/v2/my/agent",
    );

    expect(res.status).toBe(401);
  });

  it("serves the hand-built sell scenario for the recorded ship", async () => {
    const res = await fixtureFetch(loadFixture("sell"))(
      "https://api.spacetraders.io/v2/my/ships/PRJ-FX-XDKL258-1/sell",
      { method: "POST" },
    );

    expect(res.status).toBe(201);
  });
});
