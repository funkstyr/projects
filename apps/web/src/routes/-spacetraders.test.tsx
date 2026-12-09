import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import type { AnyRoute } from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { type } from "arktype";
import { afterEach, beforeEach, it, vi } from "vitest";

import statusFixture from "../../../../packages/spacetraders/fixtures/status.json" with { type: "json" };
import { Route as Layout } from "./spacetraders";
import { Route as Account } from "./spacetraders.account";
import { Route as Agent } from "./spacetraders.agents.$agentSymbol";
import { Route as Agents } from "./spacetraders.agents.index";
import { Route as Contract } from "./spacetraders.contracts.$contractId";
import { Route as Contracts } from "./spacetraders.contracts.index";
import { Route as Ship } from "./spacetraders.fleet.$shipSymbol";
import { Route as Fleet } from "./spacetraders.fleet.index";
import { Route as Overview } from "./spacetraders.index";
import { Route as Waypoint } from "./spacetraders.systems.$systemSymbol.$waypointSymbol";
import { Route as System } from "./spacetraders.systems.$systemSymbol.index";

// The recorded server status: the API validates every response against the spec, so a
// hand-built body would have to carry every required field.
const [statusEntry] = type({ body: "object" }).array().assert(statusFixture);
const STATUS = statusEntry?.body;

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

function bodyFor(pathname: string): object | undefined {
  if (pathname === "/v2/") {
    return STATUS;
  }

  return pathname === "/v2/my/agent" ? AGENT : undefined;
}

// The server's status and the agent answer; every other call fails, so each screen shows its
// error naming what it was asked for. No test reaches the live API.
function apiFetch(input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> {
  const { pathname } = new URL(new Request(input, init).url);
  const body = bodyFor(pathname);

  return Promise.resolve(
    body === undefined
      ? Response.json({ error: { message: "unavailable" } }, { status: 503 })
      : Response.json(body),
  );
}

type Placement = {
  id: string;
  path: string;
  getParentRoute: () => AnyRoute;
  caseSensitive: boolean;
};

// Where a route sits, as routeTree.gen.ts passes it to update(). Not a literal at the call:
// update()'s type doesn't list id and path (the generated file casts), and it accepts an object
// only when it shares one known option (caseSensitive, at its default).
function placement(id: string, parent: AnyRoute): Placement {
  return { id, path: id, getParentRoute: () => parent, caseSensitive: false };
}

// The SpaceTraders routes as routeTree.gen.ts nests them, under a bare root (the app's root
// renders the whole document).
function spaceTradersTree(): AnyRoute {
  const root = createRootRoute({ component: Outlet });

  const layout = Layout.update(placement("/spacetraders", root));

  const child = (route: AnyRoute, id: string): AnyRoute => route.update(placement(id, layout));

  return root.addChildren([
    layout.addChildren([
      child(Overview, "/"),
      child(Fleet, "/fleet/"),
      child(Ship, "/fleet/$shipSymbol"),
      child(Contracts, "/contracts/"),
      child(Contract, "/contracts/$contractId"),
      child(System, "/systems/$systemSymbol/"),
      child(Waypoint, "/systems/$systemSymbol/$waypointSymbol"),
      child(Agents, "/agents/"),
      child(Agent, "/agents/$agentSymbol"),
      child(Account, "/account"),
    ]),
  ]);
}

beforeEach(() => {
  vi.stubGlobal("fetch", apiFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function connectAt(path: string): Promise<void> {
  const router = createRouter({
    routeTree: spaceTradersTree(),
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  // Failed queries fail at once (/my/* queries keep their own retry count, retried without delay):
  // the API client's rate limit would otherwise hold later requests back.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });

  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await router.load();
  });

  fireEvent.input(await screen.findByLabelText("Agent token"), { target: { value: "token" } });
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));
}

// Every screen but the overview fails to load here, naming what its path asked for.
it.each([
  ["/spacetraders", "AGENT-1"],
  ["/spacetraders/fleet", "Could not load your fleet."],
  ["/spacetraders/fleet/SHIP-1", "Could not load ship SHIP-1."],
  ["/spacetraders/contracts", "Could not load your contracts."],
  ["/spacetraders/contracts/c-1", "Could not load contract."],
  ["/spacetraders/systems/X1-DG43", "Could not load the waypoints of X1-DG43."],
  ["/spacetraders/systems/X1-DG43/X1-DG43-B2", "Could not load X1-DG43-B2."],
  ["/spacetraders/agents", "Could not load the agents."],
  ["/spacetraders/agents/RIVAL", "Could not load RIVAL."],
])("%s renders its screen with the path's params", async (path, text) => {
  await connectAt(path);

  await screen.findByText(text);
});

it("/spacetraders/account renders the Account screen with no agent connected", async () => {
  const router = createRouter({
    routeTree: spaceTradersTree(),
    history: createMemoryHistory({ initialEntries: ["/spacetraders/account"] }),
  });

  await act(async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await router.load();
  });

  await screen.findByRole("heading", { name: "Account" });
  screen.getByText("No agents saved yet.");
});
