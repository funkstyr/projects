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

  it("chains the hand-built ship-with-food and sell scenarios consistently", async () => {
    const fetcher = fixtureFetch(
      loadFixture("my-agent"),
      loadFixture("ship-with-food"),
      loadFixture("sell"),
    );

    const base = "https://api.spacetraders.io/v2";
    const ship = "/my/ships/PRJ-FX-XDKL258-1";

    const before = await (await fetcher(`${base}${ship}`)).json();
    const myAgent = await (await fetcher(`${base}/my/agent`)).json();
    const sold = await (await fetcher(`${base}${ship}/sell`, { method: "POST" })).json();
    const { transaction } = sold.data;

    expect(before.data.cargo.inventory).toEqual([
      expect.objectContaining({ symbol: "FOOD", units: 2 }),
    ]);
    expect(transaction.units).toBe(2);
    expect(transaction.totalPrice).toBe(transaction.units * transaction.pricePerUnit);
    expect(sold.data.agent.credits - myAgent.data.credits).toBe(transaction.totalPrice);
    expect(sold.data.cargo).toMatchObject({ units: 0, inventory: [] });
  });
});
