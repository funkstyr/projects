import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Survey } from "@projects/spacetraders-api/query";

import { ShipScreen } from "../fleet/ship-screen";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import {
  atAsteroid,
  recordedShip,
  recordedShips,
  SHIP_SYMBOL,
  shipFixture,
  withStatus,
} from "../test/ship-fixtures";
import { defaultSurveyStore, saveSurveys } from "./survey-store";

const AGENT = "PRJ-FX-XDKL258";
const agent = { id: AGENT, token: "t", resetDate: "2026-12-06", wiped: false };

// The hand-built survey fixture's time: its surveys expire at 18:15 (SMALL) and 18:30 (MODERATE).
const NOW = Date.parse("2026-12-07T18:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function isSurveyBody(body: unknown): body is { data: { surveys: Array<Survey> } } {
  return (
    body instanceof Object &&
    "data" in body &&
    body.data instanceof Object &&
    "surveys" in body.data &&
    Array.isArray(body.data.surveys)
  );
}

// The hand-built survey fixture's two surveys.
function fixtureSurveys(): Array<Survey> {
  const body = loadFixture("survey")[0]?.body;

  if (!isSurveyBody(body)) {
    throw new Error("the survey fixture holds no surveys");
  }

  return body.data.surveys;
}

function surveyList(): HTMLElement {
  return screen.getByRole("region", { name: "Surveys" });
}

function items(): Array<string> {
  return within(surveyList())
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

it("Survey at an asteroid saves the returned surveys and lists them, soonest to expire first", async () => {
  saveAgent(defaultSessionStore(), agent);

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(atAsteroid(recordedShip())), loadFixture("survey")),
  );

  expect(
    within(await screen.findByRole("region", { name: "Surveys" })).getByText("No surveys yet."),
  ).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Survey" }));

  await waitFor(() => {
    // The clock runs on a few milliseconds, so time left reads a minute under the full span.
    expect(items()).toEqual([
      "X1-DG43-BE5F · Small · 1 ICE_WATER, 1 SILICON_CRYSTALS · 14 minutes left",
      "X1-DG43-BE5F · Moderate · 2 IRON_ORE, 1 COPPER_ORE, 1 QUARTZ_SAND · 29 minutes left",
    ]);
  });

  expect(defaultSurveyStore().surveys.toArray.map((row) => row.agentSymbol)).toEqual([
    AGENT,
    AGENT,
  ]);

  // The survey's cooldown is written to the ship, so Survey waits it out.
  const cooling = await screen.findByRole("button", { name: /^Survey \(/ });

  expect(cooling.hasAttribute("disabled")).toBe(true);
});

it("a saved survey drops off the list when it expires", async () => {
  saveAgent(defaultSessionStore(), agent);

  saveSurveys(defaultSurveyStore(), AGENT, fixtureSurveys(), NOW);

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(atAsteroid(recordedShip()))),
  );

  await waitFor(() => {
    expect(items()).toHaveLength(2);
  });

  act(() => {
    vi.advanceTimersByTime(16 * 60_000);
  });

  await waitFor(() => {
    expect(items()).toEqual([
      "X1-DG43-BE5F · Moderate · 2 IRON_ORE, 1 COPPER_ORE, 1 QUARTZ_SAND · 13 minutes left",
    ]);
  });
});

it("Survey is hidden without a surveyor, and disabled with its reason away from an asteroid", async () => {
  saveAgent(defaultSessionStore(), agent);

  const satellite = recordedShips()[1];

  if (satellite === undefined) {
    throw new Error("the recorded fleet has no second ship");
  }

  renderSt(
    <ShipScreen shipSymbol={satellite.symbol} />,
    fixtureFetch(shipFixture(withStatus(satellite, "IN_ORBIT"))),
  );

  expect(await screen.findByRole("button", { name: "Dock" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Survey/ })).toBeNull();
  expect(screen.queryByRole("region", { name: "Surveys" })).toBeNull();

  cleanup();

  renderSt(
    <ShipScreen shipSymbol={SHIP_SYMBOL} />,
    fixtureFetch(shipFixture(withStatus(recordedShip(), "IN_ORBIT"))),
  );

  const survey = await screen.findByRole("button", { name: "Survey" });

  expect(survey.hasAttribute("disabled")).toBe(true);
  expect(document.getElementById(survey.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
    "Not at an asteroid",
  );
});
