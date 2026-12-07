import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";

import { memoryStorage } from "@projects/local-store/browser-storage";
import { SPACETRADERS_BASE_URL } from "@projects/spacetraders-api/query";

import {
  activateAgent,
  connectAgent,
  disconnectAgent,
  forgetAgentAndCache,
} from "./activate-agent";
import {
  activeAgent,
  clearActive,
  createSessionStore,
  forgetAccount,
  forgetAgent,
  markWiped,
  recordCredits,
  saveAgent,
  setAccountToken,
} from "./session-store";
import type { AgentRow } from "./session-store";

const agent = (id: string): AgentRow => ({
  id,
  token: `tok-${id}`,
  resetDate: "2026-12-01",
  wiped: false,
});

it("saveAgent stores and activates", () => {
  const store = createSessionStore(memoryStorage());

  saveAgent(store, agent("A"));
  saveAgent(store, agent("B"));

  expect(store.agents.toArray.map((a) => a.id).toSorted()).toEqual(["A", "B"]);
  expect(activeAgent(store)?.id).toBe("B");
});

it("forgetAgent of the active agent leaves none active", () => {
  const store = createSessionStore(memoryStorage());

  saveAgent(store, agent("A"));
  forgetAgent(store, "A");

  expect(activeAgent(store)).toBeUndefined();
  expect(store.agents.toArray).toEqual([]);
});

it("forgetAgent of another agent keeps the active one", () => {
  const store = createSessionStore(memoryStorage());

  saveAgent(store, agent("A"));
  saveAgent(store, agent("B"));
  forgetAgent(store, "A");

  expect(activeAgent(store)?.id).toBe("B");
});

it("markWiped flags the agent", () => {
  const store = createSessionStore(memoryStorage());

  saveAgent(store, agent("A"));
  markWiped(store, "A");

  expect(activeAgent(store)?.wiped).toBe(true);
});

it("account token round-trips and forgetAccount clears it", () => {
  const store = createSessionStore(memoryStorage());

  setAccountToken(store, "one");
  setAccountToken(store, "two");
  expect(store.account.get("account")?.token).toBe("two");

  forgetAccount(store);
  expect(store.account.get("account")).toBeUndefined();
});

it("recordCredits keeps the newest 500 per agent", () => {
  const store = createSessionStore(memoryStorage());
  const start = Date.UTC(2026, 11, 1);

  for (let i = 0; i < 505; i++) {
    recordCredits(store, { agentSymbol: "A", credits: i }, new Date(start + i * 1000));
  }

  recordCredits(store, { agentSymbol: "B", credits: 1 }, new Date(start + 504 * 1000));

  const a = store.credits.toArray.filter((s) => s.agentSymbol === "A");

  expect(a).toHaveLength(500);
  expect(Math.min(...a.map((s) => s.credits))).toBe(5);
  expect(store.credits.toArray.filter((s) => s.agentSymbol === "B")).toHaveLength(1);
});

it("rows failing the schema are dropped on load", () => {
  const storage = memoryStorage();
  const good = { id: "A", token: "t", resetDate: "r", wiped: false };

  storage.setItem(
    "spacetraders:agents",
    JSON.stringify({
      "s:A": { versionKey: "1", data: good },
      "s:B": { versionKey: "1", data: { id: "B", token: 5 } },
    }),
  );

  const store = createSessionStore(storage);

  expect(store.agents.toArray.map((a) => a.id)).toEqual(["A"]);
});

it("switching agents removes only SpaceTraders queries", () => {
  const store = createSessionStore(memoryStorage());
  const client = new QueryClient();

  saveAgent(store, agent("A"));
  saveAgent(store, agent("B"));
  client.setQueryData([{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }], 1);
  client.setQueryData(["lobby"], 2);

  activateAgent(store, client, "A");

  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual([["lobby"]]);
  expect(activeAgent(store)?.id).toBe("A");
});

it("switching agents aborts an in-flight SpaceTraders query and removes it", async () => {
  const store = createSessionStore(memoryStorage());
  const client = new QueryClient();
  const key = [{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }];
  let signal: AbortSignal | undefined;

  saveAgent(store, agent("A"));

  const pending = client.query({
    queryKey: key,
    queryFn: ({ signal: s }) => {
      signal = s;

      return new Promise<number>(() => {});
    },
  });

  pending.catch(() => {});
  await Promise.resolve();

  activateAgent(store, client, "A");

  expect(signal?.aborted).toBe(true);
  expect(client.getQueryCache().getAll()).toEqual([]);
});

it("forgetAgentAndCache clears SpaceTraders queries and forgets the agent", () => {
  const store = createSessionStore(memoryStorage());
  const client = new QueryClient();

  saveAgent(store, agent("A"));
  client.setQueryData([{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }], 1);
  client.setQueryData(["lobby"], 2);

  forgetAgentAndCache(store, client, "A");

  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual([["lobby"]]);
  expect(store.agents.toArray).toEqual([]);
  expect(activeAgent(store)).toBeUndefined();
});

it("clearActive leaves no agent active and keeps every agent saved", () => {
  const store = createSessionStore(memoryStorage());

  saveAgent(store, agent("A"));
  clearActive(store);

  expect(activeAgent(store)).toBeUndefined();
  expect(store.agents.toArray.map((a) => a.id)).toEqual(["A"]);
});

it("disconnectAgent clears SpaceTraders queries and the active agent, keeping it saved", () => {
  const store = createSessionStore(memoryStorage());
  const client = new QueryClient();

  saveAgent(store, agent("A"));
  client.setQueryData([{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }], 1);
  client.setQueryData(["lobby"], 2);

  disconnectAgent(store, client);

  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual([["lobby"]]);
  expect(activeAgent(store)).toBeUndefined();
  expect(store.agents.get("A")?.token).toBe("tok-A");
});

it("forgetting an agent that isn't active keeps the cached SpaceTraders queries", () => {
  const store = createSessionStore(memoryStorage());
  const client = new QueryClient();

  saveAgent(store, agent("A"));
  saveAgent(store, agent("B"));
  client.setQueryData([{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }], 1);

  forgetAgentAndCache(store, client, "A");

  expect(client.getQueryData([{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }])).toBe(1);
  expect(activeAgent(store)?.id).toBe("B");
});

it("connectAgent clears SpaceTraders queries, then saves and activates the new agent", () => {
  const store = createSessionStore(memoryStorage());
  const client = new QueryClient();

  saveAgent(store, agent("A"));
  client.setQueryData([{ _id: "getMyAgent", baseUrl: SPACETRADERS_BASE_URL }], 1);
  client.setQueryData(["lobby"], 2);

  connectAgent(store, client, agent("B"));

  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual([["lobby"]]);
  expect(activeAgent(store)?.id).toBe("B");
  expect(store.agents.get("A")).toBeDefined();
});
