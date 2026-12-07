import { screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import { defaultSessionStore, recordCredits, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import type { Fixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { OverviewScreen } from "./overview-screen";

const agent = { id: "PRJ-FX-XDKL258", token: "t", resetDate: "2026-12-06", wiped: false };

// The recorded contract, accepted (the recording is an offered contract).
const activeContracts: Fixture = [
  {
    method: "GET",
    path: "/my/contracts",
    status: 200,
    body: {
      data: [
        {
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
        },
      ],
      meta: { total: 1, page: 1, limit: 10 },
    },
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
});

it("shows the reset countdown", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(<OverviewScreen />, scenario());

  expect(await screen.findByText(/^Next reset in \d+h \d{2}m$/)).toBeTruthy();
});
