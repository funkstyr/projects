import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import type { Ship } from "@projects/spacetraders-api/query";

import { defaultKnownSystems } from "../galaxy/known-systems";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import { atGate, recordedShip, SHIP_SYMBOL, shipFixture, withStatus } from "../test/ship-fixtures";
import { SURVEY_AGENT } from "../test/survey-fixtures";
import { ShipScreen } from "./ship-screen";

beforeEach(() => {
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
});

// The ship's fixtures, the gate's (its connections), the system's waypoints and the jump.
function gateFetch(ship: Ship) {
  return fixtureFetch(
    shipFixture(ship),
    loadFixture("jump-gate"),
    loadFixture("system-waypoints"),
    loadFixture("jump"),
  );
}

function known(systemSymbol: string): ReadonlyArray<string> | undefined {
  return defaultKnownSystems().systems.toArray.find(({ id }) => id === systemSymbol)?.reasons;
}

function cooling(ship: Ship): Ship {
  return {
    ...ship,
    cooldown: {
      ...ship.cooldown,
      remainingSeconds: 60,
      expiration: new Date(Date.now() + 60_000).toISOString(),
    },
  };
}

async function openDialog(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole("button", { name: "Navigate" }));

  return screen.findByRole("dialog");
}

it("at a gate, offers a jump to each of its connections", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, gateFetch(atGate(recordedShip())));

  const dialog = await openDialog();

  fireEvent.click(await within(dialog).findByRole("combobox", { name: "Jump to" }));

  const options = await screen.findAllByRole("option", { name: /through/ });

  expect(options.map((option) => option.textContent)).toEqual([
    "X1-KV7 through X1-KV7-I52",
    "X1-QZ2 through X1-QZ2-I52",
  ]);
});

it("jumps to the chosen gate, and the ship shows its new system", async () => {
  const spy = postBodies(gateFetch(atGate(recordedShip())));

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, spy.fetch);

  const dialog = await openDialog();

  fireEvent.click(await within(dialog).findByRole("combobox", { name: "Jump to" }));
  fireEvent.click(await screen.findByRole("option", { name: "X1-KV7 through X1-KV7-I52" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Jump" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  expect(spy.bodies).toEqual([{ waypointSymbol: "X1-KV7-I52" }]);
  await screen.findByRole("link", { name: "X1-KV7-I52" });

  // The new system is known: one of the agent's ships is there.
  await waitFor(() => {
    expect(known("X1-KV7")).toContain("ship");
  });
});

it("records the gate's connections as known systems", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, gateFetch(atGate(recordedShip())));

  await openDialog();

  await waitFor(() => {
    expect(known("X1-QZ2")).toEqual(["gate"]);
  });
});

it("disables Jump with its reason while the ship cools down", async () => {
  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, gateFetch(cooling(atGate(recordedShip()))));

  const dialog = await openDialog();
  const jump = within(dialog).getByRole("button", { name: "Jump" });

  expect(jump).toHaveProperty("disabled", true);
  expect(within(dialog).getByText("Cooling down").id).toBe(jump.getAttribute("aria-describedby"));
});

it("offers no jump away from a gate", async () => {
  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    gateFetch(withStatus(recordedShip(), "IN_ORBIT")),
  );

  const dialog = await openDialog();

  expect(within(dialog).queryByRole("combobox", { name: "Jump to" })).toBeNull();
  expect(within(dialog).queryByRole("button", { name: "Jump" })).toBeNull();
});
