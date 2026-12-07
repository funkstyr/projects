import { createElement } from "react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import { configureSpaceTraders, getMyAgentOptions } from "@projects/spacetraders-api/query";

import { fixtureFetch } from "../test/fixture-fetch";
import { agentState, isWiped, myQuery, retryUnlessUnauthorized, switchableAgents } from "./reset";
import type { AgentRow } from "./session-store";
import { useServerStatus } from "./use-server-status";

const agent: AgentRow = { id: "A", token: "t", resetDate: "2026-12-01", wiped: false };

const unauthorized = {
  error: { code: 4100, message: "Failed to parse token. Token is missing or empty." },
  status: 401,
};

const serverError = { error: { message: "boom", code: 500 }, status: 500 };

it("no agent -> none", () => {
  expect(agentState(undefined, "2026-12-01", undefined)).toBe("none");
});

it("same resetDate -> active", () => {
  expect(agentState(agent, "2026-12-01", undefined)).toBe("active");
});

it("newer server resetDate -> wiped", () => {
  expect(agentState(agent, "2026-12-08", undefined)).toBe("wiped");
});

it("a stored wiped flag -> wiped", () => {
  expect(agentState({ ...agent, wiped: true }, "2026-12-01", undefined)).toBe("wiped");
});

it("401 -> wiped", () => {
  expect(agentState(agent, "2026-12-01", unauthorized)).toBe("wiped");
});

it("a body code of 401 without an HTTP status is not a wipe", () => {
  const bodyOnly = { error: { message: "x", code: 401 } };

  expect(agentState(agent, "2026-12-01", bodyOnly)).toBe("active");
  expect(retryUnlessUnauthorized(0, bodyOnly)).toBe(true);
});

it("500 -> active (transient)", () => {
  expect(agentState(agent, "2026-12-01", serverError)).toBe("active");
});

it("a retry predicate never retries 401", () => {
  expect(retryUnlessUnauthorized(0, unauthorized)).toBe(false);
  expect(retryUnlessUnauthorized(0, serverError)).toBe(true);
  expect(retryUnlessUnauthorized(2, serverError)).toBe(false);
});

it("useServerStatus maps GET / to resetDate, nextReset and leaderboards", async () => {
  const body = {
    status: "ok",
    version: "v2",
    resetDate: "2026-12-01",
    description: "",
    stats: { agents: 1, ships: 1, systems: 1, waypoints: 1 },
    leaderboards: { mostCredits: [], mostSubmittedCharts: [] },
    serverResets: { next: "2026-12-08T00:00:00Z", frequency: "weekly" },
    announcements: [],
    links: [],
  };

  // The client is a module singleton another test file may have configured: give it this fetch.
  configureSpaceTraders({
    getToken: () => undefined,
    fetch: fixtureFetch([{ method: "GET", path: "/", status: 200, body }]),
  });

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);

  const { result } = renderHook(() => useServerStatus(), { wrapper });

  await waitFor(() => expect(result.current.resetDate).toBe("2026-12-01"));
  expect(result.current.nextReset).toBe("2026-12-08T00:00:00Z");
  expect(result.current.leaderboards?.mostCredits).toEqual([]);
});

it("myQuery keeps the generated queryKey and marks the query silent", () => {
  const generated = getMyAgentOptions();
  const options = myQuery(generated, { enabled: false });

  expect(options.queryKey).toEqual(generated.queryKey);
  expect(options.meta).toEqual({ silent: true });
  expect(options.retry).toBe(retryUnlessUnauthorized);
  expect(options.enabled).toBe(false);
  expect(options.queryFn).toBeTypeOf("function");
});

it("an agent is wiped when flagged or older than the server's reset", () => {
  expect(isWiped(agent, "2026-12-01")).toBe(false);
  expect(isWiped(agent, undefined)).toBe(false);
  expect(isWiped({ ...agent, wiped: true }, "2026-12-01")).toBe(true);
  expect(isWiped(agent, "2026-12-08")).toBe(true);
});

it("switchable agents are the saved ones neither active nor wiped", () => {
  const rows: Array<AgentRow> = [
    agent,
    { ...agent, id: "B" },
    { ...agent, id: "C", wiped: true },
    { ...agent, id: "D", resetDate: "2026-11-24" },
  ];

  expect(switchableAgents(rows, "A", "2026-12-01").map((row) => row.id)).toEqual(["B"]);
  expect(switchableAgents(rows, undefined, "2026-12-01").map((row) => row.id)).toEqual(["A", "B"]);
});
