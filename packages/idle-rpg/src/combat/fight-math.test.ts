import { expect, test } from "vitest";

import { getMob } from "../content/mobs";
import { fightPlan } from "./fight-math";
import type { CombatStats } from "./fight-math";

const RAT = getMob("field-rat");

const NOVICE: CombatStats = { melee: 1, defence: 1, stamina: 1, power: 0, armour: 0 };

test("a novice kills a Field rat in about seven seconds, eating one shrimp", () => {
  const plan = fightPlan(NOVICE, RAT, 8);

  expect(plan.killMs).toBe(6667);
  expect(plan.foodPerKill).toBe(1);
});

test("a higher Melee Level kills faster", () => {
  const trained = fightPlan({ ...NOVICE, melee: 20 }, RAT, 8);

  expect(trained.killMs).toBeLessThan(fightPlan(NOVICE, RAT, 8).killMs);
});

test("a higher Defence Level eats less Food", () => {
  const tough = { ...RAT, attack: 10 };

  const novice = fightPlan(NOVICE, tough, 8);
  const guarded = fightPlan({ ...NOVICE, defence: 60 }, tough, 8);

  expect(guarded.foodPerKill).toBeLessThan(novice.foodPerKill);
});

test("Food that heals more is eaten less", () => {
  const tough = { ...RAT, attack: 10 };

  expect(fightPlan(NOVICE, tough, 80).foodPerKill).toBeLessThan(
    fightPlan(NOVICE, tough, 8).foodPerKill,
  );
});

test("no kill is quicker than the shortest swing", () => {
  const plan = fightPlan({ ...NOVICE, melee: 99, power: 500 }, RAT, 8);

  expect(plan.killMs).toBe(1200);
});
