import type { Survey } from "@projects/spacetraders-api/query";

import { loadFixture } from "./fixture-fetch";

// The recorded agent, as the test session store saves it.
export const SURVEY_AGENT = {
  id: "PRJ-FX-XDKL258",
  token: "t",
  resetDate: "2026-12-06",
  wiped: false,
};

// The hand-built survey fixture's time: its surveys expire at 18:15 (SMALL) and 18:30 (MODERATE).
export const SURVEY_NOW = Date.parse("2026-12-07T18:00:00Z");

function isSurveyBody(body: unknown): body is { data: { surveys: Array<Survey> } } {
  return (
    body instanceof Object &&
    "data" in body &&
    body.data instanceof Object &&
    "surveys" in body.data &&
    Array.isArray(body.data.surveys)
  );
}

// The hand-built survey fixture's two surveys: SMALL (ICE_WATER, SILICON_CRYSTALS), then MODERATE
// (2 IRON_ORE, COPPER_ORE, QUARTZ_SAND).
export function fixtureSurveys(): Array<Survey> {
  const body = loadFixture("survey")[0]?.body;

  if (!isSurveyBody(body)) {
    throw new Error("the survey fixture holds no surveys");
  }

  return body.data.surveys;
}
