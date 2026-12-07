import { screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ALL_CONTRACTS_KEY } from "../contracts/all-contracts-query";
import { defaultSessionStore, recordCredits, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { OverviewScreen } from "./overview-screen";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

// An accepted contract (the recording's is offered), on page 2 of /my/contracts: the overview
// reads every page.
const accepted = {
  id: "c-active",
  factionSymbol: "COSMIC",
  type: "PROCUREMENT",
  terms: {
    deadline: "2026-12-14T17:54:22.982Z",
    payment: { onAccepted: 1531, onFulfilled: 9698 },
    deliver: [
      {
        tradeSymbol: "COPPER_ORE",
        destinationSymbol: "X1-DG43-H54",
        unitsRequired: 55,
        unitsFulfilled: 0,
      },
    ],
  },
  accepted: true,
  fulfilled: false,
  expiration: "2026-12-08T17:54:22.982Z",
  deadlineToAccept: "2026-12-08T17:54:22.982Z",
};

const recordedOffer = loadFixture("contracts")[0]?.body;

const offered =
  recordedOffer instanceof Object && "data" in recordedOffer && Array.isArray(recordedOffer.data)
    ? recordedOffer.data
    : [];

const activeContracts: Fixture = [
  {
    method: "GET",
    path: "/my/contracts?page=1&limit=20",
    status: 200,
    body: { data: offered, meta: { total: offered.length + 1, page: 1, limit: 20 } },
  },
  {
    method: "GET",
    path: "/my/contracts?page=2&limit=20",
    status: 200,
    body: { data: [accepted], meta: { total: offered.length + 1, page: 2, limit: 20 } },
  },
];

function scenario(...extra: Array<Fixture>): typeof fetch {
  return fixtureFetch(
    loadFixture("status"),
    loadFixture("my-agent"),
    loadFixture("contracts"),
    ...extra,
  );
}

it("shows credits and HQ link", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<OverviewScreen />, scenario(activeContracts));

  expect(await screen.findByText("PRJ-FX-XDKL258")).toBeTruthy();
  expect(await screen.findByText("175,000")).toBeTruthy();

  const hq = screen.getByRole("link", { name: "X1-DG43-A1" });

  expect(hq.getAttribute("href")).toBe("/spacetraders/systems/X1-DG43/X1-DG43-A1");
  expect(screen.getByText("Credits history starts now")).toBeTruthy();

  const contract = await screen.findByRole("link", { name: /PROCUREMENT/ });

  expect(contract.getAttribute("href")).toBe("/spacetraders/contracts/c-active");
});

it("records a credit sample on each agent fetch", async () => {
  const store = defaultSessionStore();

  saveAgent(store, agent);

  renderSt(<OverviewScreen />, scenario());

  await waitFor(() => {
    expect(store.credits.toArray).toHaveLength(1);
  });

  expect(store.credits.toArray[0]).toMatchObject({
    agentSymbol: "PRJ-FX-XDKL258",
    credits: 175_000,
  });
});

it("shows the credits chart once there are two samples", async () => {
  const store = defaultSessionStore();

  saveAgent(store, agent);
  recordCredits(
    store,
    { agentSymbol: agent.id, credits: 100_000 },
    new Date("2026-12-05T10:00:00Z"),
  );
  recordCredits(
    store,
    { agentSymbol: agent.id, credits: 150_000 },
    new Date("2026-12-06T10:00:00Z"),
  );

  renderSt(<OverviewScreen />, scenario());

  expect(await screen.findByRole("figure", { name: "Credits over time" })).toBeTruthy();
  expect(screen.queryByText("Credits history starts now")).toBeNull();

  // The line itself arrives with the lazily loaded charts chunk.
  expect(
    await screen.findByLabelText("Credits over time", { selector: "svg" }, { timeout: 5000 }),
  ).toBeTruthy();
});

it("shows the reset countdown", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<OverviewScreen />, scenario());

  expect(await screen.findByText(/^Next reset in \d+h \d{2}m$/)).toBeTruthy();
});

it("ending the reset countdown refetches SpaceTraders queries and leaves others alone", async () => {
  saveAgent(defaultSessionStore(), agent);

  const status: Fixture = [
    {
      method: "GET",
      path: "/",
      status: 200,
      body: {
        status: "ok",
        version: "v2",
        resetDate: "2026-12-06",
        description: "",
        stats: { agents: 1, ships: 1, systems: 1, waypoints: 1 },
        leaderboards: { mostCredits: [], mostSubmittedCharts: [] },
        serverResets: { next: "2020-01-01T00:00:00Z", frequency: "weekly" },
        announcements: [],
        links: [],
      },
    },
  ];

  const real = scenario(status);

  const spy = Object.assign(
    vi.fn((input: Parameters<typeof fetch>[0], init?: RequestInit) => real(input, init)),
    { preconnect: () => undefined },
  );

  const client = renderSt(<OverviewScreen />, spy);

  client.setQueryData(["lobby"], 1);

  const agentCalls = (): number =>
    spy.mock.calls.filter(([input]) => new Request(input).url.endsWith("/my/agent")).length;

  await waitFor(() => {
    expect(agentCalls()).toBe(2);
  });

  expect(client.getQueryState(["lobby"])?.isInvalidated).toBe(false);
});

it("a failed contracts fetch says so with the API message, not 'No active contracts'", async () => {
  saveAgent(defaultSessionStore(), agent);

  const failing: Fixture = [
    {
      method: "GET",
      path: "/my/contracts?page=1&limit=20",
      status: 500,
      body: { error: { code: 500, message: "Contracts are down." } },
    },
  ];

  // /my/* queries retry anything but a 401: retry at once.
  renderSt(<OverviewScreen />, scenario(failing), { retryDelay: 0 });

  const section = await screen.findByRole("region", { name: "Active contracts" });

  expect(
    await within(section).findByText("Could not load your contracts: Contracts are down."),
  ).toBeTruthy();
  expect(within(section).queryByText("No active contracts")).toBeNull();
});

it("a failed agent fetch shows its error and Retry", async () => {
  saveAgent(defaultSessionStore(), agent);

  const failing: Fixture = [
    {
      method: "GET",
      path: "/my/agent",
      status: 500,
      body: { error: { code: 500, message: "Agent service unavailable." } },
    },
  ];

  // /my/* queries retry anything but a 401: retry at once.
  renderSt(<OverviewScreen />, scenario(failing), { retryDelay: 0 });

  const alert = await screen.findByRole("alert");

  expect(alert.textContent).toContain("Could not load your agent: Agent service unavailable.");
  expect(within(alert).getByRole("button", { name: "Retry" })).toBeTruthy();
});

it("a failed background refetch keeps the loaded contracts", async () => {
  saveAgent(defaultSessionStore(), agent);

  let failing = false;

  const inner = scenario(activeContracts);

  const down = fixtureFetch([
    {
      method: "GET",
      path: "/my/contracts?page=1&limit=20",
      status: 500,
      body: { error: { code: 500, message: "Contracts are down." } },
    },
  ]);

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> =>
    failing && new Request(input, init).url.includes("/my/contracts")
      ? down(input, init)
      : inner(input, init);

  const client = renderSt(
    <OverviewScreen />,
    Object.assign(handler, { preconnect: () => undefined }),
    { retryDelay: 0 },
  );

  expect(await screen.findByRole("link", { name: /PROCUREMENT/ })).toBeTruthy();

  failing = true;
  await client.refetchQueries({ queryKey: ALL_CONTRACTS_KEY });

  expect(client.getQueryState(ALL_CONTRACTS_KEY)?.status).toBe("error");

  await waitFor(() => {
    expect(screen.queryByText(/Could not load your contracts/)).toBeNull();
  });

  expect(screen.getByRole("link", { name: /PROCUREMENT/ })).toBeTruthy();
});
