import { useCallback } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useStNavigate } from "@projects/spacetraders/spacetraders-app";

import {
  RouterLink,
  SpaceTradersAccountPage,
  SpaceTradersFleetPage,
  SpaceTradersLayout,
  SpaceTradersOverviewPage,
} from "./spacetraders-page";
import { renderInRouter } from "./testing/render-in-router";

const STATUS = {
  status: "online",
  version: "v2",
  resetDate: "2026-12-06",
  serverResets: { next: "2026-12-20T00:00:00.000Z", frequency: "weekly" },
  leaderboards: { mostCredits: [], mostSubmittedCharts: [] },
};

const AGENT = {
  data: {
    accountId: "acct",
    symbol: "AGENT-1",
    headquarters: "X1-DG43-A1",
    credits: 175_000,
    startingFaction: "COSMIC",
    shipCount: 2,
  },
};

// Two ships, one docked and one in orbit: just the fields the fleet table reads.
function ship(symbol: string, role: string, status: string) {
  return {
    symbol,
    registration: { name: symbol, factionSymbol: "COSMIC", role },
    nav: { systemSymbol: "X1-DG43", waypointSymbol: "X1-DG43-A1", status, flightMode: "CRUISE" },
    fuel: { current: 10, capacity: 100 },
    cargo: { units: 0, capacity: 40, inventory: [] },
    mounts: [],
    modules: [],
  };
}

const SHIPS = {
  data: [ship("AGENT-1-1", "COMMAND", "DOCKED"), ship("AGENT-1-2", "SATELLITE", "IN_ORBIT")],
  meta: { total: 2, page: 1, limit: 20 },
};

function bodyFor(pathname: string): typeof STATUS | typeof AGENT | typeof SHIPS | undefined {
  if (pathname === "/v2/") {
    return STATUS;
  }

  if (pathname === "/v2/my/ships") {
    return SHIPS;
  }

  return pathname === "/v2/my/agent" ? AGENT : undefined;
}

// The server's status and the agent answer; every other call fails. No test reaches the live API.
function apiFetch(input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> {
  const { pathname } = new URL(new Request(input, init).url);
  const body = bodyFor(pathname);

  return Promise.resolve(
    body === undefined
      ? Response.json({ error: { message: "unavailable" } }, { status: 503 })
      : Response.json(body),
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(apiFetch));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("layout renders ConnectScreen with no session", async () => {
  await renderInRouter(() => (
    <SpaceTradersLayout>
      <p>Signed-in content</p>
    </SpaceTradersLayout>
  ));

  expect(document.querySelector("[data-game-header] h1")?.textContent).toBe("SpaceTraders");
  expect(await screen.findByRole("button", { name: "Connect" })).toBeTruthy();
  expect(screen.queryByText("Signed-in content")).toBeNull();
});

it("an agent's session shows the sections, System once its HQ is known", async () => {
  await renderInRouter(
    () => (
      <SpaceTradersLayout>
        <SpaceTradersOverviewPage />
      </SpaceTradersLayout>
    ),
    "/projects/spacetraders",
    "/projects",
  );

  fireEvent.input(await screen.findByLabelText("Agent token"), { target: { value: "token" } });
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));

  const system = await screen.findByRole("link", { name: "System" });

  expect(system.getAttribute("href")).toBe("/projects/spacetraders/systems/X1-DG43");
  expect(screen.getByRole("link", { name: "Fleet" }).getAttribute("href")).toBe(
    "/projects/spacetraders/fleet",
  );
  expect(screen.getByRole("link", { name: "Trade" }).getAttribute("href")).toBe(
    "/projects/spacetraders/trade",
  );
  expect(screen.getByRole("link", { name: "Account" }).getAttribute("href")).toBe(
    "/projects/spacetraders/account",
  );
  expect(await screen.findByText("AGENT-1")).toBeTruthy();
});

// A saved agent, as the session store keeps it (localStorage rows under spacetraders:*).
function saveAgentRow(symbol: string, wiped: boolean, active: boolean): void {
  const agents = JSON.parse(localStorage.getItem("spacetraders:agents") ?? "{}");

  agents[`s:${symbol}`] = {
    versionKey: "1",
    data: { id: symbol, token: `tok-${symbol}`, resetDate: "2026-12-06", wiped },
  };
  localStorage.setItem("spacetraders:agents", JSON.stringify(agents));

  if (active) {
    localStorage.setItem(
      "spacetraders:active",
      JSON.stringify({
        "s:active": { versionKey: "1", data: { id: "active", agentSymbol: symbol } },
      }),
    );
  }
}

// The API paths asked so far.
function asked(): Array<string> {
  return vi
    .mocked(fetch)
    .mock.calls.map(([input, init]) => new URL(new Request(input, init).url).pathname);
}

function renderAccount(): ReturnType<typeof renderInRouter> {
  return renderInRouter(
    () => (
      <SpaceTradersLayout>
        <SpaceTradersAccountPage />
      </SpaceTradersLayout>
    ),
    "/projects/spacetraders/account",
    "/projects",
  );
}

it("the account page shows with no agent active, in place of the Connect screen", async () => {
  saveAgentRow("AGENT-2", false, false);

  await renderAccount();

  expect(await screen.findByRole("heading", { name: "Account" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Switch to AGENT-2" })).toBeTruthy();
});

it("the account page shows past a wiped agent, asking nothing of /my/*", async () => {
  saveAgentRow("AGENT-2", false, false);
  saveAgentRow("AGENT-1", true, true);

  const router = await renderAccount();

  expect(await screen.findByRole("heading", { name: "Account" })).toBeTruthy();

  await waitFor(() => expect(asked()).toContain("/v2/"));

  expect(asked().filter((path) => path.startsWith("/v2/my/"))).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Switch to AGENT-2" }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/spacetraders"));
});

// Stands in for a system-map mark click, which navigates without a link.
function OpenFleet(): React.ReactElement {
  const navigate = useStNavigate();

  const open = useCallback(() => navigate({ to: "fleet" }), [navigate]);

  return (
    <button type="button" onClick={open}>
      Open fleet
    </button>
  );
}

it("navigate goes through the router, keeping the basepath", async () => {
  const router = await renderInRouter(
    () => (
      <SpaceTradersLayout>
        <OpenFleet />
      </SpaceTradersLayout>
    ),
    "/projects/spacetraders",
    "/projects",
  );

  fireEvent.input(await screen.findByLabelText("Agent token"), { target: { value: "token" } });
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));
  fireEvent.click(await screen.findByRole("button", { name: "Open fleet" }));

  await waitFor(() => expect(router.state.location.pathname).toBe("/spacetraders/fleet"));

  expect(router.history.location.pathname).toBe("/projects/spacetraders/fleet");
});

it("renderLink produces router links with basepath", async () => {
  await renderInRouter(
    () => <RouterLink href="/spacetraders/fleet">Fleet</RouterLink>,
    "/projects/spacetraders",
    "/projects",
  );

  expect(screen.getByRole("link", { name: "Fleet" }).getAttribute("href")).toBe(
    "/projects/spacetraders/fleet",
  );
});

function renderFleet(path: string): ReturnType<typeof renderInRouter> {
  saveAgentRow("AGENT-1", false, true);

  return renderInRouter(
    () => (
      <SpaceTradersLayout>
        <SpaceTradersFleetPage />
      </SpaceTradersLayout>
    ),
    path,
    "/projects",
  );
}

// The ship symbol in each row's first cell.
function fleetRows(): Array<string> {
  return within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]?.textContent ?? "");
}

it("a filtered URL renders the table filtered", async () => {
  await renderFleet("/projects/spacetraders/fleet?fleet.status=IN_ORBIT");

  expect(await screen.findByRole("button", { name: "Remove Status: In orbit" })).toBeTruthy();
  expect(fleetRows()).toEqual(["AGENT-1-2"]);
});

it("a chip writes the filter to the URL", async () => {
  const router = await renderFleet("/projects/spacetraders/fleet");

  const status = await screen.findByRole("group", { name: "Status" });

  fireEvent.click(within(status).getByRole("button", { name: "Docked 1" }));

  await waitFor(() => expect(router.state.location.search).toEqual({ "fleet.status": "DOCKED" }));

  expect(router.history.location.search).toBe("?fleet.status=DOCKED");
  expect(fleetRows()).toEqual(["AGENT-1-1"]);
});

it("a chip keeps the URL's other params and the page", async () => {
  const router = await renderFleet("/projects/spacetraders/fleet?debug=true&tags=%5B%22a%22%5D");

  const status = await screen.findByRole("group", { name: "Status" });

  fireEvent.click(within(status).getByRole("button", { name: "Docked 1" }));

  await waitFor(() =>
    expect(router.state.location.search).toEqual({
      debug: true,
      tags: ["a"],
      "fleet.status": "DOCKED",
    }),
  );

  expect(router.state.location.pathname).toBe("/spacetraders/fleet");
});
