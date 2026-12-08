import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import {
  atAsteroid,
  atGasGiant,
  recordedShip,
  recordedShips,
  SHIP_SYMBOL,
  shipFixture,
  withStatus,
} from "../test/ship-fixtures";
import { SURVEY_AGENT } from "../test/survey-fixtures";
import { ShipScreen } from "./ship-screen";

// The hand-built siphon fixture's time: its cooldown ends a minute later.
const NOW = Date.parse("2026-12-07T18:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
});

afterEach(() => {
  vi.useRealTimers();
});

// Each live status line's text (Extract and Siphon each announce their yield in one).
function statusTexts(): Array<string> {
  return screen.getAllByRole("status").map((status) => status.textContent);
}

function reasonOf(button: HTMLElement): string | null | undefined {
  return document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent;
}

it("Siphon at a gas giant announces the yield; the hold and cooldown follow", async () => {
  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(atGasGiant(recordedShip())), loadFixture("siphon")),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Siphon" }));

  await waitFor(() => {
    expect(statusTexts()).toContain("Siphoned 7 HYDROCARBON");
  });

  const cooling = await screen.findByRole("button", { name: /^Siphon \(/ });

  expect(cooling.hasAttribute("disabled")).toBe(true);
  expect(reasonOf(cooling)).toBe("Cooling down");
  expect(within(screen.getByRole("table")).getByRole("cell", { name: "HYDROCARBON" })).toBeTruthy();
});

it("a refused Siphon shows the server's message", async () => {
  const message = "Ship PRJ-FX-XDKL258-1 cargo hold is full.";

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(atGasGiant(recordedShip())), [
      {
        method: "POST",
        path: `/my/ships/${SHIP_SYMBOL}/siphon`,
        status: 400,
        body: { error: { code: 4228, message } },
      },
    ]),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Siphon" }));

  expect((await screen.findByRole("alert")).textContent).toBe(message);
});

it("Siphon is disabled with its reason away from a gas giant", async () => {
  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(atAsteroid(recordedShip()))),
  );

  const siphon = await screen.findByRole("button", { name: "Siphon" });

  expect(siphon.hasAttribute("disabled")).toBe(true);
  expect(reasonOf(siphon)).toBe("Not at a gas giant");
});

it("a ship without a gas siphon is offered no Siphon", async () => {
  const satellite = recordedShips()[1];

  if (satellite === undefined) {
    throw new Error("the recorded fleet has no second ship");
  }

  renderSt(
    <ShipScreen shipSymbol={satellite.symbol} />,
    fixtureFetch(shipFixture(atGasGiant(withStatus(satellite, "IN_ORBIT")))),
  );

  expect(await screen.findByRole("button", { name: "Dock" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Siphon/ })).toBeNull();
});
