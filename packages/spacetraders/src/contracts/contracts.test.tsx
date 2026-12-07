import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import { getMyAgentQueryKey } from "@projects/spacetraders-api/query";
import type {
  Contract,
  DeliverContractResponse,
  FulfillContractResponse,
  GetMyAgentResponse,
  Ship,
} from "@projects/spacetraders-api/query";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { recordedShip, withStatus } from "../test/ship-fixtures";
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

  expect(await screen.findByText("COSMIC")).toBeTruthy();
  expect(screen.getByText("PROCUREMENT")).toBeTruthy();
  expect(screen.getByText("1531 / 9698")).toBeTruthy();
  expect(screen.getByText("Open")).toBeTruthy();

  const row = screen.getByRole("link", { name: /COSMIC/ });

  expect(row.getAttribute("href")).toBe(`/spacetraders/contracts/${CONTRACT_ID}`);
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

it("deliver updates the meter, then fulfil pays out", async () => {
  saveAgent(defaultSessionStore(), agent);

  const base = recordedShip();
  const loaded = { ...base.cargo, units: 12, inventory: [copper] };
  const ship = { ...shipAt(base, "SHIP-OK", DESTINATION, "DOCKED"), cargo: loaded };

  const accepted = withDelivery(starting, DESTINATION, 0);
  const delivered = withDelivery(starting, DESTINATION, 55);
  const settled = { ...delivered, fulfilled: true };

  const deliverBody: DeliverContractResponse = {
    data: { contract: delivered, cargo: { ...loaded, units: 0, inventory: [] } },
  };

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
    fixtureFetch(contractFixture(accepted), [
      {
        method: "GET",
        path: "/my/ships?page=1&limit=20",
        status: 200,
        body: { data: [ship], meta: { total: 1, page: 1, limit: 20 } },
      },
      {
        method: "POST",
        path: `/my/contracts/${CONTRACT_ID}/deliver`,
        status: 200,
        body: deliverBody,
      },
      {
        method: "POST",
        path: `/my/contracts/${CONTRACT_ID}/fulfill`,
        status: 200,
        body: fulfillBody,
      },
    ]),
  );

  expect((await screen.findByRole("button", { name: "Fulfil" })).hasAttribute("disabled")).toBe(
    true,
  );
  expect(screen.getByRole("meter", { name: "COPPER_ORE" }).getAttribute("aria-valuenow")).toBe("0");

  fireEvent.click(await screen.findByRole("button", { name: /SHIP-OK/ }));

  await waitFor(() => {
    expect(screen.getByRole("meter", { name: "COPPER_ORE" }).getAttribute("aria-valuenow")).toBe(
      "55",
    );
  });

  fireEvent.click(screen.getByRole("button", { name: "Fulfil" }));

  expect(await screen.findByText("Fulfilled")).toBeTruthy();
  expect(client.getQueryData<GetMyAgentResponse>(getMyAgentQueryKey())?.data.credits).toBe(200_000);
});
