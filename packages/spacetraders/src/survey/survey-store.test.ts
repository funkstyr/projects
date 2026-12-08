import { expect, it } from "vitest";

import { memoryStorage } from "@projects/local-store/browser-storage";
import type { Survey } from "@projects/spacetraders-api/query";

import { createSurveyStore, forgetSurvey, liveSurveys, saveSurveys } from "./survey-store";

const NOW = Date.parse("2026-12-07T18:00:00Z");

function survey(signature: string, expiration: string): Survey {
  return {
    signature,
    symbol: "X1-DG43-BE5F",
    deposits: [{ symbol: "IRON_ORE" }, { symbol: "COPPER_ORE" }],
    expiration,
    size: "MODERATE",
  };
}

const later = survey("S-LATER", "2026-12-07T18:30:00Z");
const sooner = survey("S-SOONER", "2026-12-07T18:15:00Z");
const expired = survey("S-OLD", "2026-12-07T17:59:00Z");

it("saves surveys for their agent, as the API returned them, soonest to expire first", () => {
  const store = createSurveyStore(memoryStorage());

  saveSurveys(store, "AGENT-A", [later, sooner], NOW);

  expect(liveSurveys(store.surveys.toArray, "AGENT-A", NOW)).toEqual([sooner, later]);
});

it("keeps each agent's surveys apart", () => {
  const store = createSurveyStore(memoryStorage());

  saveSurveys(store, "AGENT-A", [later], NOW);
  saveSurveys(store, "AGENT-B", [sooner], NOW);

  expect(liveSurveys(store.surveys.toArray, "AGENT-B", NOW)).toEqual([sooner]);
});

it("an expired survey is never saved, and is dropped from what's read", () => {
  const store = createSurveyStore(memoryStorage());

  saveSurveys(store, "AGENT-A", [later, expired], NOW);

  expect(store.surveys.toArray.map((row) => row.id)).toEqual(["S-LATER"]);
  expect(liveSurveys(store.surveys.toArray, "AGENT-A", Date.parse("2026-12-07T18:31:00Z"))).toEqual(
    [],
  );
});

it("a save deletes every agent's expired rows", () => {
  const store = createSurveyStore(memoryStorage());

  saveSurveys(store, "AGENT-A", [sooner], NOW);
  saveSurveys(store, "AGENT-B", [later], Date.parse("2026-12-07T18:20:00Z"));

  expect(store.surveys.toArray.map((row) => row.id)).toEqual(["S-LATER"]);
});

it("survives a reload from the same storage", () => {
  const storage = memoryStorage();

  saveSurveys(createSurveyStore(storage), "AGENT-A", [later], NOW);

  expect(liveSurveys(createSurveyStore(storage).surveys.toArray, "AGENT-A", NOW)).toEqual([later]);
});

it("forgets one survey, and a signature it doesn't hold", () => {
  const store = createSurveyStore(memoryStorage());

  saveSurveys(store, "AGENT-A", [later, sooner], NOW);
  forgetSurvey(store, "S-LATER");
  forgetSurvey(store, "S-MISSING");

  expect(liveSurveys(store.surveys.toArray, "AGENT-A", NOW)).toEqual([sooner]);
});
