import { expect, test } from "vitest";

import { getAction } from "../content/catalog";
import { awaySummary } from "./away-summary";
import { emptySave, settle, startAction, startFight } from "./engine";
import type { Save } from "./engine";

const T0 = 1_000_000;
const BRONZE = getAction("smelt-bronze-bar");

function holding(items: Save["items"]): Save {
  return { ...emptySave(), items };
}

test("an absence that changed nothing has an empty summary", () => {
  const save = startAction(emptySave(), "mine-copper-ore", T0);

  expect(awaySummary(save, save)).toBeNull();
});

test("the summary lists Items gained and spent and XP per Skill", () => {
  const before = startAction(holding({ "copper-ore": 5, "tin-ore": 5 }), "smelt-bronze-bar", T0);
  const after = settle(before, T0 + 2 * BRONZE.intervalMs).save;

  expect(awaySummary(before, after)).toEqual({
    gained: [{ item: "bronze-bar", count: 4 }],
    spent: [
      { item: "copper-ore", count: 2 },
      { item: "tin-ore", count: 2 },
    ],
    xp: [{ skill: "smithing", xp: 2 * BRONZE.xp }],
    stopReason: null,
  });
});

test("the summary carries the Stop Reason when the Action ended while away", () => {
  const before = startAction(holding({ "copper-ore": 10, "tin-ore": 3 }), "smelt-bronze-bar", T0);
  const after = settle(before, T0 + 3_600_000).save;

  expect(awaySummary(before, after)?.stopReason).toEqual({ kind: "out-of", item: "tin-ore" });
  expect(awaySummary(before, after)?.gained).toEqual([{ item: "bronze-bar", count: 6 }]);
});

test("after a Fight it reports the drops gained, the Food eaten and the XP each Combat Skill earned", () => {
  const before = startFight(holding({ "cooked-shrimp": 10 }), "field-rat", "cooked-shrimp", T0);
  const { save: after } = settle(before, T0 + 3 * 6667);

  const summary = awaySummary(before, after);

  expect(summary?.gained).toContainEqual({ item: "bones", count: 3 });
  expect(summary?.spent).toEqual([{ item: "cooked-shrimp", count: 3 }]);
  expect(summary?.xp).toEqual([
    { skill: "melee", xp: 12 },
    { skill: "defence", xp: 9 },
    { skill: "stamina", xp: 9 },
  ]);
});
