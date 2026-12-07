import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  getContractQueryKey,
  getMyAgentQueryKey,
  getMyShipQueryKey,
} from "@projects/spacetraders-api/query";
import type {
  Contract,
  DeliverContractResponse,
  FulfillContractResponse,
  GetContractResponse,
  GetMyAgentResponse,
  GetMyShipResponse,
  Ship,
} from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { recordedShip, withStatus } from "../test/ship-fixtures";
import { ALL_CONTRACTS_KEY } from "./all-contracts-query";
import { ContractScreen } from "./contract-screen";
import { ContractsScreen } from "./contracts-screen";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

const CONTRACT_ID = "cmxdkl2mg9x4tv86yynth31g2";
const DESTINATION = "X1-DG43-A1";

function isContract(value: unknown): value is Contract {
  return value instanceof Object && "terms" in value && "accepted" in value;
}

// The recorded starting contract (not accepted), as typed data.
function recordedContract(): Contract {
  const body = loadFixture("contracts")[0]?.body;

  const first =
    body instanceof Object && "data" in body && Array.isArray(body.data) ? body.data[0] : null;

  if (!isContract(first)) {
    throw new Error("Fixture contracts holds no contract");
  }

  return first;
}

const starting = recordedContract();

function contractFixture(contract: Contract): Fixture {
  return [
    {
      method: "GET",
      path: `/my/contracts/${CONTRACT_ID}`,
      status: 200,
      body: { data: contract },
    },
  ];
}

function withDelivery(contract: Contract, destination: string, fulfilled: number): Contract {
  const deliver = (contract.terms.deliver ?? []).map((good) =>
    Object.assign({}, good, { destinationSymbol: destination, unitsFulfilled: fulfilled }),
  );

  return Object.assign({}, contract, {
    accepted: true,
    terms: Object.assign({}, contract.terms, { deliver }),
  });
}

it("lists the starting contract", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <ContractsScreen />,
    fixtureFetch([
      {
        method: "GET",
        path: "/my/contracts?page=1&limit=20",
        status: 200,
        body: { data: [starting], meta: { total: 1, page: 1, limit: 20 } },
      },
    ]),
  );

  // Cells, not the filter chips of the same names.
  expect(await screen.findByRole("cell", { name: "COSMIC" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "PROCUREMENT" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "1531 / 9698" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "Open" })).toBeTruthy();

  const row = screen.getByRole("link", { name: /COSMIC/ });

  expect(row.getAttribute("href")).toBe(`/spacetraders/contracts/${CONTRACT_ID}`);
});

// The starting contract and an accepted copy delivering IRON_ORE, as one page.
function twoContracts(): Fixture {
  const accepted = Object.assign({}, withDelivery(starting, DESTINATION, 0), {
    id: "accepted-contract",
    terms: Object.assign({}, starting.terms, {
      deliver: [
        {
          tradeSymbol: "IRON_ORE",
          destinationSymbol: DESTINATION,
          unitsRequired: 10,
          unitsFulfilled: 0,
        },
      ],
    }),
  });

  return [
    {
      method: "GET",
      path: "/my/contracts?page=1&limit=20",
      status: 200,
      body: { data: [starting, accepted], meta: { total: 2, page: 1, limit: 20 } },
    },
  ];
}

function contractLinks(): Array<string | null> {
  return screen.getAllByRole("link").map((link) => link.getAttribute("href"));
}

it("contracts filter by a status chip", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<ContractsScreen />, fixtureFetch(twoContracts()));

  const status = await screen.findByRole("group", { name: "Status" });

  fireEvent.click(within(status).getByRole("button", { name: "Accepted 1" }));

  await waitFor(() =>
    expect(contractLinks()).toEqual(["/spacetraders/contracts/accepted-contract"]),
  );

  expect(screen.getByRole("status").textContent).toBe("1 of 2");
});

it("the contracts search matches a good to deliver, from the URL", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<ContractsScreen />, fixtureFetch(twoContracts()), {
    search: { "contracts.q": "copper" },
  });

  await screen.findByRole("group", { name: "Status" });

  expect(contractLinks()).toEqual([`/spacetraders/contracts/${CONTRACT_ID}`]);
});

it("accept updates status and credits", async () => {
  saveAgent(defaultSessionStore(), agent);

  const client = renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(contractFixture(starting), loadFixture("accept-contract")),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Accept" }));

  expect(await screen.findByText("Accepted")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();

  const cached = client.getQueryData<GetMyAgentResponse>(getMyAgentQueryKey());

  expect(cached?.data.credits).toBe(176_457);
});

it("a failed accept shows the API message and keeps the contract open", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(contractFixture(starting), [
      {
        method: "POST",
        path: `/my/contracts/${CONTRACT_ID}/accept`,
        status: 400,
        body: { error: { code: 4500, message: "Contract expired." } },
      },
    ]),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Accept" }));

  expect(await screen.findByText("Contract expired.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Accept" })).toBeTruthy();
});

function shipAt(base: Ship, symbol: string, waypoint: string, status: "DOCKED" | "IN_ORBIT") {
  const holding = base.cargo.inventory;

  return {
    ...withStatus(base, status),
    symbol,
    nav: { ...base.nav, status, waypointSymbol: waypoint },
    cargo: { ...base.cargo, inventory: holding },
  };
}

const copper = {
  symbol: "COPPER_ORE" as const,
  name: "Copper Ore",
  description: "Copper ore.",
  units: 12,
};

it("deliver lists only ships docked at the destination holding the good", async () => {
  saveAgent(defaultSessionStore(), agent);

  const base = recordedShip();

  const loaded = { ...base.cargo, units: 12, inventory: [copper] };
  const empty = { ...base.cargo, units: 0, inventory: [] };

  const ships = [
    { ...shipAt(base, "SHIP-OK", DESTINATION, "DOCKED"), cargo: loaded },
    { ...shipAt(base, "SHIP-EMPTY", DESTINATION, "DOCKED"), cargo: empty },
    { ...shipAt(base, "SHIP-ORBIT", DESTINATION, "IN_ORBIT"), cargo: loaded },
    { ...shipAt(base, "SHIP-ELSEWHERE", "X1-DG43-B2", "DOCKED"), cargo: loaded },
  ];

  const accepted = withDelivery(starting, DESTINATION, 0);

  renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(contractFixture(accepted), [
      {
        method: "GET",
        path: "/my/ships?page=1&limit=20",
        status: 200,
        body: { data: ships, meta: { total: ships.length, page: 1, limit: 20 } },
      },
    ]),
  );

  expect(await screen.findByRole("button", { name: /SHIP-OK/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /SHIP-EMPTY/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /SHIP-ORBIT/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /SHIP-ELSEWHERE/ })).toBeNull();
});

function shipsFixture(ships: Array<Ship>): Fixture {
  return [
    {
      method: "GET",
      path: "/my/ships?page=1&limit=20",
      status: 200,
      body: { data: ships, meta: { total: ships.length, page: 1, limit: 20 } },
    },
  ];
}

function loadedShip(units: number): Ship {
  const base = recordedShip();

  return {
    ...shipAt(base, "SHIP-OK", DESTINATION, "DOCKED"),
    cargo: { ...base.cargo, units, inventory: [{ ...copper, units }] },
  };
}

function postFails(action: string, message: string): Fixture {
  return [
    {
      method: "POST",
      path: `/my/contracts/${CONTRACT_ID}/${action}`,
      status: 400,
      body: { error: { code: 4500, message } },
    },
  ];
}

// Wraps a fetch to record the body of each request to `path`.
type Recorded = { fetch: typeof fetch; bodies: Array<unknown> };

function recordBodies(inner: typeof fetch, path: string): Recorded {
  const bodies: Array<unknown> = [];

  const handler = async (
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ): Promise<Response> => {
    const request = new Request(input, init);

    if (request.method === "POST" && new URL(request.url).pathname.endsWith(path)) {
      bodies.push(JSON.parse(await request.clone().text()));
    }

    return inner(input, init);
  };

  return { fetch: Object.assign(handler, { preconnect: () => undefined }), bodies };
}

it("deliver sends only the remaining units when the ship holds more", async () => {
  saveAgent(defaultSessionStore(), agent);

  const almost = withDelivery(starting, DESTINATION, 50);

  const recorded = recordBodies(
    fixtureFetch(
      contractFixture(almost),
      shipsFixture([loadedShip(12)]),
      postFails("deliver", "x"),
    ),
    "/deliver",
  );

  renderSt(<ContractScreen contractId={CONTRACT_ID} />, recorded.fetch);

  fireEvent.click(await screen.findByRole("button", { name: "Deliver 5 COPPER_ORE from SHIP-OK" }));

  await waitFor(() => {
    expect(recorded.bodies).toHaveLength(1);
  });

  expect(recorded.bodies[0]).toEqual({
    shipSymbol: "SHIP-OK",
    tradeSymbol: "COPPER_ORE",
    units: 5,
  });
});

it("deliver writes the contract and the ship's cargo into the caches", async () => {
  saveAgent(defaultSessionStore(), agent);

  const ship = loadedShip(12);
  const accepted = withDelivery(starting, DESTINATION, 0);
  const delivered = withDelivery(starting, DESTINATION, 12);

  const deliverBody: DeliverContractResponse = {
    data: { contract: delivered, cargo: { ...ship.cargo, units: 0, inventory: [] } },
  };

  const client = renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(contractFixture(accepted), shipsFixture([ship]), [
      {
        method: "POST",
        path: `/my/contracts/${CONTRACT_ID}/deliver`,
        status: 200,
        body: deliverBody,
      },
    ]),
  );

  const shipKey = getMyShipQueryKey({ path: { shipSymbol: ship.symbol } });

  client.setQueryData<GetMyShipResponse>(shipKey, { data: ship });
  client.setQueryData<Array<Contract>>(ALL_CONTRACTS_KEY, [accepted]);

  fireEvent.click(await screen.findByRole("button", { name: /SHIP-OK/ }));

  await waitFor(() => {
    expect(screen.getByRole("meter", { name: "COPPER_ORE" }).getAttribute("aria-valuenow")).toBe(
      "12",
    );
  });

  expect(client.getQueryData<Array<Contract>>(ALL_CONTRACTS_KEY)).toEqual([delivered]);
  expect(client.getQueryData<GetMyShipResponse>(shipKey)?.data.cargo.units).toBe(0);
});

it("a failed deliver shows the API message and leaves the caches untouched", async () => {
  saveAgent(defaultSessionStore(), agent);

  const ship = loadedShip(12);
  const accepted = withDelivery(starting, DESTINATION, 0);

  const client = renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(
      contractFixture(accepted),
      shipsFixture([ship]),
      postFails("deliver", "Ship is not at the destination."),
    ),
  );

  const shipKey = getMyShipQueryKey({ path: { shipSymbol: ship.symbol } });
  const shipData: GetMyShipResponse = { data: ship };

  client.setQueryData<GetMyShipResponse>(shipKey, shipData);

  const contractKey = getContractQueryKey({ path: { contractId: CONTRACT_ID } });

  fireEvent.click(await screen.findByRole("button", { name: /SHIP-OK/ }));

  const before = client.getQueryData<GetContractResponse>(contractKey);

  expect(await screen.findByText("Ship is not at the destination.")).toBeTruthy();
  expect(client.getQueryData<GetMyShipResponse>(shipKey)).toBe(shipData);
  expect(client.getQueryData<GetContractResponse>(contractKey)).toBe(before);
});

it("a failed fulfil shows the API message and leaves the contract cache untouched", async () => {
  saveAgent(defaultSessionStore(), agent);

  const delivered = withDelivery(starting, DESTINATION, 55);

  const client = renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(
      contractFixture(delivered),
      shipsFixture([]),
      postFails("fulfill", "Contract terms not met."),
    ),
  );

  const contractKey = getContractQueryKey({ path: { contractId: CONTRACT_ID } });

  fireEvent.click(await screen.findByRole("button", { name: "Fulfil" }));

  const before = client.getQueryData<GetContractResponse>(contractKey);

  expect(await screen.findByText("Contract terms not met.")).toBeTruthy();
  expect(client.getQueryData<GetContractResponse>(contractKey)).toBe(before);
  expect(client.getQueryData<GetMyAgentResponse>(getMyAgentQueryKey())).toBeUndefined();
});

it("deliver then fulfil pays out", async () => {
  saveAgent(defaultSessionStore(), agent);

  const settled = { ...withDelivery(starting, DESTINATION, 55), fulfilled: true };

  const fulfillBody: FulfillContractResponse = {
    data: {
      contract: settled,
      agent: {
        accountId: "x",
        symbol: "PRJ-FX-XDKL258",
        headquarters: DESTINATION,
        credits: 200_000,
        startingFaction: "COSMIC",
        shipCount: 2,
      },
    },
  };

  const client = renderSt(
    <ContractScreen contractId={CONTRACT_ID} />,
    fixtureFetch(contractFixture(withDelivery(starting, DESTINATION, 55)), shipsFixture([]), [
      {
        method: "POST",
        path: `/my/contracts/${CONTRACT_ID}/fulfill`,
        status: 200,
        body: fulfillBody,
      },
    ]),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Fulfil" }));

  expect(await screen.findByText("Fulfilled")).toBeTruthy();
  expect(client.getQueryData<GetMyAgentResponse>(getMyAgentQueryKey())?.data.credits).toBe(200_000);
});

describe("deadlines in the user's zone", () => {
  const zone = process.env["TZ"];

  // 02:00 UTC on the 14th: still the 13th in New York.
  const lateNight = Object.assign({}, starting, {
    terms: Object.assign({}, starting.terms, { deadline: "2026-12-14T02:00:00.000Z" }),
  });

  afterEach(() => {
    if (zone === undefined) {
      delete process.env["TZ"];
    } else {
      process.env["TZ"] = zone;
    }
  });

  it("the contracts list shows the local date", async () => {
    process.env["TZ"] = "America/New_York";
    saveAgent(defaultSessionStore(), agent);

    renderSt(
      <ContractsScreen />,
      fixtureFetch([
        {
          method: "GET",
          path: "/my/contracts?page=1&limit=20",
          status: 200,
          body: { data: [lateNight], meta: { total: 1, page: 1, limit: 20 } },
        },
      ]),
    );

    expect(await screen.findByText("Dec 13, 2026")).toBeTruthy();
  });

  it("the contract shows the local date and time", async () => {
    process.env["TZ"] = "America/New_York";
    saveAgent(defaultSessionStore(), agent);

    renderSt(<ContractScreen contractId={CONTRACT_ID} />, fixtureFetch(contractFixture(lateNight)));

    expect(await screen.findByText(/Deadline Dec 13, 2026, 9:00 PM,/)).toBeTruthy();
  });
});
