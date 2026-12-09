import { expect, test } from "vitest";

import { fightPlan } from "../combat/fight-math";
import { getAction } from "../content/catalog";
import { getMob } from "../content/mobs";
import { effectiveIntervalMs } from "./engine";
import { finite, positive } from "./postcondition";

const NOVICE = { style: "melee", attack: 1, defence: 1, stamina: 1, power: 0, armour: 0 } as const;

test("finite and positive pass a good number through", () => {
  expect(finite(0, "x")).toBe(0);
  expect(positive(1200, "x")).toBe(1200);
});

test("finite refuses NaN and Infinity; positive also refuses 0", () => {
  expect(() => finite(Number.NaN, "killMs")).toThrow("killMs is NaN, not a finite number");
  expect(() => finite(Infinity, "foodPerKill")).toThrow(/foodPerKill is Infinity/);
  expect(() => positive(0, "interval")).toThrow("interval is 0, not above 0");
});

test("a Food that heals nothing makes the fight plan throw, not ask for endless Food", () => {
  expect(() => fightPlan(NOVICE, getMob("field-rat"), 0)).toThrow(/foodPerKill is Infinity/);
});

test("an Action with no interval makes its interval throw, not credit forever", () => {
  const instant = { ...getAction("mine-copper-ore"), intervalMs: 0 };

  expect(() => effectiveIntervalMs(instant, {})).toThrow(
    "mine-copper-ore's interval is 0, not above 0",
  );
});
