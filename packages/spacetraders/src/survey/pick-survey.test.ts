import { expect, it } from "vitest";

import type { Survey } from "@projects/spacetraders-api/query";

import { defaultSurvey, surveysAt } from "./pick-survey";

function survey(signature: string, symbol: string, deposits: Array<string>): Survey {
  return {
    signature,
    symbol,
    deposits: deposits.map((good) => ({ symbol: good })),
    expiration: "2026-12-07T18:30:00Z",
    size: "SMALL",
  };
}

// Soonest to expire first, as liveSurveys returns them.
const ice = survey("S-ICE", "X1-A", ["ICE_WATER", "ICE_WATER", "SILICON_CRYSTALS"]);
const iron = survey("S-IRON", "X1-A", ["IRON_ORE", "IRON_ORE", "COPPER_ORE", "QUARTZ_SAND"]);
const elsewhere = survey("S-B", "X1-B", ["IRON_ORE", "IRON_ORE", "IRON_ORE"]);

it("keeps only the waypoint's surveys", () => {
  expect(surveysAt([ice, iron, elsewhere], "X1-A")).toEqual([ice, iron]);
});

it("defaults to the most deposits of the last chosen good", () => {
  expect(defaultSurvey([ice, iron], "ICE_WATER")).toBe(ice);
  expect(defaultSurvey([ice, iron], "COPPER_ORE")).toBe(iron);
});

it("with no good chosen yet, or none listing it, the most deposits overall", () => {
  expect(defaultSurvey([ice, iron], undefined)).toBe(iron);
  expect(defaultSurvey([ice, iron], "GOLD_ORE")).toBe(iron);
});

it("a tie goes to the survey that expires soonest", () => {
  const twin = survey("S-TWIN", "X1-A", ["ICE_WATER", "ICE_WATER", "IRON_ORE"]);

  expect(defaultSurvey([ice, twin], "ICE_WATER")).toBe(ice);
});

it("none without surveys", () => {
  expect(defaultSurvey([], "IRON_ORE")).toBeUndefined();
});
