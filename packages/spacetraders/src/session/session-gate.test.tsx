import type { ReactNode } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { getMyShips } from "@projects/spacetraders-api/query";

import { ShipScreen } from "../fleet/ship-screen";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { SHIP_PATH, SHIP_SYMBOL } from "../test/ship-fixtures";
import { spyFetch } from "../test/spy-fetch";
import { SessionGate } from "./session-gate";
import { clearActive, defaultSessionStore, saveAgent } from "./session-store";
import { useServerStatus } from "./use-server-status";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

it("no agent shows the connect screen", () => {
  renderSt(<SessionGate>inside</SessionGate>, fixtureFetch(loadFixture("status")));

  expect(screen.getByRole("button", { name: "Connect" })).toBeTruthy();
  expect(screen.queryByText("inside")).toBeNull();
});

it("a wiped agent shows the wiped notice with a register button", async () => {
  saveAgent(defaultSessionStore(), { ...agent, resetDate: "2026-11-29" });

  renderSt(
    <SessionGate>inside</SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent")),
  );

  expect(
    await screen.findByText("Your agent PRJ-FX-XDKL258 was wiped in the 2026-12-06 reset."),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Register a new agent" })).toBeTruthy();
});

it("an active agent renders the children", async () => {
  saveAgent(defaultSessionStore(), agent);

  const client = renderSt(
    <SessionGate>inside</SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent")),
  );

  expect(await screen.findByText("inside")).toBeTruthy();

  const silent = client
    .getQueryCache()
    .getAll()
    .map((query) => query.meta?.["silent"]);

  expect(silent).toEqual([true, true]);
});

it("a mid-session 401 shows the wiped notice and asks /my/agent once", async () => {
  saveAgent(defaultSessionStore(), agent);

  const real = fixtureFetch(loadFixture("status"), loadFixture("error-401"));

  const spy = Object.assign(
    vi.fn((input: Parameters<typeof fetch>[0], init?: RequestInit) => real(input, init)),
    { preconnect: () => undefined },
  );

  // retryDelay 0: a retry, if the 401 guard let one through, lands within a few ticks.
  renderSt(<SessionGate>inside</SessionGate>, spy, { retryDelay: 0 });

  expect(await screen.findByText(/Your agent PRJ-FX-XDKL258 was wiped/)).toBeTruthy();

  for (let tick = 0; tick < 5; tick += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- each tick lets a pending retry run
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  }

  const myAgentCalls = spy.mock.calls.filter(([input]) =>
    new Request(input).url.endsWith("/my/agent"),
  );

  expect(myAgentCalls).toHaveLength(1);
  expect(screen.queryByText("inside")).toBeNull();
});

const unauthorized = { error: { code: 4100, message: "Token reset date does not match." } };

function rejected(method: string, path: string): Fixture {
  return [{ method, path, status: 401, body: unauthorized }];
}

it("a 401 on a ship query shows the wiped notice for the last reset", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <SessionGate>
      <ShipScreen shipSymbol={SHIP_SYMBOL} />
    </SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent"), rejected("GET", SHIP_PATH)),
  );

  expect(
    await screen.findByText("Your agent PRJ-FX-XDKL258 was wiped in the last reset."),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Register a new agent" })).toBeTruthy();
});

it("a 401 on a ship action shows the wiped notice", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <SessionGate>
      <ShipScreen shipSymbol={SHIP_SYMBOL} />
    </SessionGate>,
    fixtureFetch(
      loadFixture("status"),
      loadFixture("my-agent"),
      loadFixture("ship"),
      rejected("POST", `${SHIP_PATH}/orbit`),
    ),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Orbit" }));

  expect(await screen.findByText(/Your agent PRJ-FX-XDKL258 was wiped/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Register a new agent" })).toBeTruthy();
});

it("a 401 for another token (connecting a new agent) leaves the active agent alone", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <SessionGate>inside</SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent"), rejected("GET", "/my/ships")),
  );

  expect(await screen.findByText("inside")).toBeTruthy();

  await expect(getMyShips({ auth: "someone-else" })).rejects.toThrow(
    "Token reset date does not match.",
  );

  expect(screen.getByText("inside")).toBeTruthy();
  expect(defaultSessionStore().agents.get(agent.id)?.wiped).toBe(false);
});

const other = { ...agent, id: "PRJ-OTHER" };

const accountPage = <p>account</p>;

it("the wiped notice offers a switch when another usable agent is saved", async () => {
  const store = defaultSessionStore();

  saveAgent(store, other);
  saveAgent(store, { ...agent, wiped: true });

  renderSt(<SessionGate>inside</SessionGate>, fixtureFetch(loadFixture("status")));

  expect(await screen.findByText(/Your agent PRJ-FX-XDKL258 was wiped/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Switch agent" }).getAttribute("href")).toBe(
    "/spacetraders/account",
  );
});

it("the wiped notice offers no switch when every other agent is wiped too", async () => {
  const store = defaultSessionStore();

  saveAgent(store, { ...other, wiped: true });
  saveAgent(store, { ...agent, wiped: true });

  renderSt(<SessionGate>inside</SessionGate>, fixtureFetch(loadFixture("status")));

  expect(await screen.findByText(/Your agent PRJ-FX-XDKL258 was wiped/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Switch agent" })).toBeNull();
});

it("no active agent with saved agents offers a switch beside Connect", () => {
  const store = defaultSessionStore();

  saveAgent(store, other);
  clearActive(store);

  renderSt(<SessionGate>inside</SessionGate>, fixtureFetch(loadFixture("status")));

  expect(screen.getByRole("button", { name: "Connect" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Switch agent" })).toBeTruthy();
});

it("ungated content replaces the connect screen when no agent is active", () => {
  renderSt(
    <SessionGate ungated={accountPage}>inside</SessionGate>,
    fixtureFetch(loadFixture("status")),
  );

  expect(screen.getByText("account")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Connect" })).toBeNull();
  expect(screen.queryByText("inside")).toBeNull();
});

it("a wiped agent shows the ungated content without asking /my/agent", async () => {
  saveAgent(defaultSessionStore(), { ...agent, wiped: true });

  const spy = spyFetch(fixtureFetch(loadFixture("status"), loadFixture("my-agent")));

  renderSt(<SessionGate ungated={accountPage}>inside</SessionGate>, spy.fetch);

  expect(screen.getByText("account")).toBeTruthy();

  await waitFor(() => {
    expect(spy.count("GET", "/")).toBe(1);
  });

  expect(spy.count("GET", "/my/agent")).toBe(0);
});

it("an active agent renders the children even with ungated content", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <SessionGate ungated={accountPage}>inside</SessionGate>,
    fixtureFetch(loadFixture("status"), loadFixture("my-agent")),
  );

  expect(await screen.findByText("inside")).toBeTruthy();
  expect(screen.queryByText("account")).toBeNull();
});

// Mounts its children once the server status has answered, as a gate does that stays mounted
// while the status refreshes.
function AfterStatus({ children }: { children: ReactNode }): ReactNode {
  const { resetDate } = useServerStatus();

  return resetDate === undefined ? null : children;
}

it("an agent older than the server's reset asks nothing of /my/agent", async () => {
  saveAgent(defaultSessionStore(), { ...agent, resetDate: "2026-11-29" });

  const spy = spyFetch(fixtureFetch(loadFixture("status"), loadFixture("my-agent")));

  renderSt(
    <AfterStatus>
      <SessionGate>inside</SessionGate>
    </AfterStatus>,
    spy.fetch,
  );

  expect(await screen.findByText(/Your agent PRJ-FX-XDKL258 was wiped/)).toBeTruthy();

  await new Promise((resolve) => {
    setTimeout(resolve, 20);
  });

  expect(spy.count("GET", "/my/agent")).toBe(0);
});
