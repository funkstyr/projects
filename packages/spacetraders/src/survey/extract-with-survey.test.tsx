import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Survey } from "@projects/spacetraders-api/query";

import { ShipScreen } from "../fleet/ship-screen";
import { defaultSessionStore, saveAgent } from "../session/session-store";
import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { postBodies } from "../test/post-bodies";
import { renderSt } from "../test/render-st";
import { atAsteroid, recordedShip, SHIP_SYMBOL, shipFixture } from "../test/ship-fixtures";
import { fixtureSurveys, SURVEY_AGENT, SURVEY_NOW } from "../test/survey-fixtures";
import { defaultSurveyStore, saveSurveys } from "./survey-store";

const EXTRACT_PATH = `/my/ships/${SHIP_SYMBOL}/extract`;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(SURVEY_NOW);
  saveAgent(defaultSessionStore(), SURVEY_AGENT);
});

afterEach(() => {
  vi.useRealTimers();
});

function renderAtAsteroid(...more: Array<ReturnType<typeof loadFixture>>) {
  const posts = postBodies(fixtureFetch(shipFixture(atAsteroid(recordedShip())), ...more));

  renderSt(<ShipScreen shipSymbol={SHIP_SYMBOL} />, posts.fetch);

  return posts;
}

function surveyOfSize(size: Survey["size"]): Survey {
  const found = fixtureSurveys().find((survey) => survey.size === size);

  if (found === undefined) {
    throw new Error(`the survey fixture has no ${size} survey`);
  }

  return found;
}

// Each live status line's text (Extract and Siphon each announce their yield in one).
function statusTexts(): Array<string> {
  return screen.getAllByRole("status").map((status) => status.textContent);
}

function picker(): HTMLElement {
  return screen.getByRole("combobox", { name: "Extract with" });
}

function holdRows(): Array<string> {
  return within(screen.getByRole("table"))
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.textContent);
}

it("picks the survey with the most deposits and extracts with it: the yield is announced, the hold and cooldown follow", async () => {
  saveSurveys(defaultSurveyStore(), SURVEY_AGENT.id, fixtureSurveys(), SURVEY_NOW);

  const posts = renderAtAsteroid(loadFixture("extract-with-survey"));

  await waitFor(() => {
    expect(picker().textContent).toContain("Moderate · 2 IRON_ORE, 1 COPPER_ORE, 1 QUARTZ_SAND");
  });

  fireEvent.click(screen.getByRole("button", { name: "Extract" }));

  await waitFor(() => {
    expect(statusTexts()).toContain("Extracted 5 IRON_ORE");
  });

  expect(posts.bodies).toEqual([surveyOfSize("MODERATE")]);
  expect(
    (await screen.findByRole("button", { name: /^Extract \(/ })).hasAttribute("disabled"),
  ).toBe(true);
  expect(holdRows().some((row) => row.includes("IRON_ORE"))).toBe(true);
});

it("No survey extracts without one", async () => {
  saveSurveys(defaultSurveyStore(), SURVEY_AGENT.id, fixtureSurveys(), SURVEY_NOW);

  const posts = renderAtAsteroid(loadFixture("extract"));

  fireEvent.click(await screen.findByRole("combobox", { name: "Extract with" }));
  fireEvent.click(await screen.findByRole("option", { name: "No survey" }));
  fireEvent.click(screen.getByRole("button", { name: "Extract" }));

  await waitFor(() => {
    expect(statusTexts()).toContain("Extracted 3 COPPER_ORE");
  });

  expect(posts.bodies).toEqual([undefined]);
});

it("an exhausted survey is forgotten and the server's message shown", async () => {
  saveSurveys(defaultSurveyStore(), SURVEY_AGENT.id, fixtureSurveys(), SURVEY_NOW);

  const message = "Ship survey failed. Target signature is no longer in a valid state.";

  renderAtAsteroid([
    {
      method: "POST",
      path: `${EXTRACT_PATH}/survey`,
      status: 409,
      body: { error: { code: 4224, message } },
    },
  ]);

  await waitFor(() => {
    expect(picker().textContent).toContain("Moderate");
  });

  fireEvent.click(screen.getByRole("button", { name: "Extract" }));

  expect((await screen.findByRole("alert")).textContent).toBe(message);

  await waitFor(() => {
    expect(defaultSurveyStore().surveys.toArray.map((row) => row.id)).toEqual([
      surveyOfSize("SMALL").signature,
    ]);
  });

  expect(picker().textContent).toContain("Small");
});

it("without a survey here, plain Extract and no picker", async () => {
  renderAtAsteroid(loadFixture("extract"));

  expect(await screen.findByRole("button", { name: "Extract" })).toBeTruthy();
  expect(screen.queryByRole("combobox", { name: "Extract with" })).toBeNull();
});
