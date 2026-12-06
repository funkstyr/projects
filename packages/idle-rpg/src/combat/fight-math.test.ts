import { expect, test } from "vitest";

import { getMob } from "../content/mobs";
import { fightPlan } from "./fight-math";
import type { CombatStats } from "./fight-math";

const RAT = getMob("field-rat");

const NOVICE: CombatStats = {
  style: "melee",
  attack: 1,
  defence: 1,
  stamina: 1,
  power: 0,
  armour: 0,
};

test("a novice kills a Field rat in about seven seconds, eating one shrimp", () => {
  const plan = fightPlan(NOVICE, RAT, 8);

  expect(plan.killMs).toBe(6667);
  expect(plan.foodPerKill).toBe(1);
});

test("a higher Melee Level kills faster", () => {
  const trained = fightPlan({ ...NOVICE, attack: 20 }, RAT, 8);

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
  const plan = fightPlan({ ...NOVICE, attack: 99, power: 500 }, RAT, 8);

  expect(plan.killMs).toBe(1200);
});

// No Defence or Armour, so every hit lands whole: at Melee 2 a kill deals 4 damage a
// second to a Mob with no defence, and a novice's full health is 12.
const BARE: CombatStats = {
  style: "melee",
  attack: 2,
  defence: 0,
  stamina: 1,
  power: 0,
  armour: 0,
};

const bareMob = (health: number) => ({ ...RAT, health, attack: 1, defence: 0 });

test("a kill that costs exactly the player's full health is not Too Strong", () => {
  const plan = fightPlan(BARE, bareMob(48), 8);

  expect(plan.killMs).toBe(12_000);
  expect(plan.tooStrong).toBe(false);
});

test("a kill that costs one point more than full health is Too Strong", () => {
  const plan = fightPlan(BARE, bareMob(52), 8);

  expect(plan.killMs).toBe(13_000);
  expect(plan.tooStrong).toBe(true);
});

test("a higher Stamina Level raises the Too Strong threshold", () => {
  expect(fightPlan({ ...BARE, stamina: 20 }, bareMob(52), 8).tooStrong).toBe(false);
});

test("more Power kills faster", () => {
  const armed = fightPlan({ ...NOVICE, power: 4 }, RAT, 8);

  expect(armed.killMs).toBeLessThan(fightPlan(NOVICE, RAT, 8).killMs);
});

test("more Armour eats less Food", () => {
  const tough = { ...RAT, attack: 10 };

  const bare = fightPlan(NOVICE, tough, 8);
  const armoured = fightPlan({ ...NOVICE, armour: 60 }, tough, 8);

  expect(armoured.foodPerKill).toBeLessThan(bare.foodPerKill);
});

test.each(["ranged", "magic"] as const)(
  "%s kills in the same time, eating the same Food, as Melee at the same Level and Power",
  (style) => {
    const armed = { ...NOVICE, attack: 10, power: 8 };
    const { ammoPerKill: _ammo, ...plan } = fightPlan({ ...armed, style }, RAT, 8);

    expect({ ...plan, ammoPerKill: 0 }).toEqual(fightPlan(armed, RAT, 8));
  },
);

test("Melee needs no Ammunition", () => {
  expect(fightPlan(NOVICE, RAT, 8).ammoPerKill).toBe(0);
});

// A novice archer kills a Field rat in 6667 ms: three 2.4 s attacks, the last one cut short.
test("a Ranged kill burns one Ammunition per attack, rounded up", () => {
  expect(fightPlan({ ...NOVICE, style: "ranged" }, RAT, 8).ammoPerKill).toBe(3);
});

test("a slower kill burns more Ammunition", () => {
  const archer: CombatStats = { ...NOVICE, style: "ranged" };
  const ogre = getMob("hill-ogre");

  expect(fightPlan(archer, ogre, 8).ammoPerKill).toBeGreaterThan(
    fightPlan(archer, RAT, 8).ammoPerKill,
  );
});
