import { expect, test } from "vitest";

import { fightPlan } from "../combat/fight-math";
import { FOOD_HEAL } from "./food";
import { MOB_IDS, MOBS } from "./mobs";

const SHRIMP = FOOD_HEAL["cooked-shrimp"];

const atLevel = (level: number) => ({
  style: "melee" as const,
  attack: level,
  defence: level,
  stamina: level,
  power: 0,
  armour: 0,
});

test("every Mob is listed once in MOB_IDS, in the same order", () => {
  expect(MOB_IDS).toEqual(MOBS.map((mob) => mob.id));
});

test("the bronze Area holds five Mobs, weakest first, across Levels 1 to 14", () => {
  expect(MOBS.map((mob) => mob.level)).toEqual([1, 4, 7, 10, 14]);
});

test("a player with every Combat Skill at a Mob's Level can fight it", () => {
  const tooStrong = MOBS.filter((mob) => fightPlan(atLevel(mob.level), mob, SHRIMP).tooStrong);

  expect(tooStrong.map((mob) => mob.name)).toEqual([]);
});

test("only the first Mob can be fought at Level 1", () => {
  const fightable = MOBS.filter((mob) => !fightPlan(atLevel(1), mob, SHRIMP).tooStrong);

  expect(fightable.map((mob) => mob.name)).toEqual(["Field rat"]);
});

test("every Mob has a Drop Table, each chance between 0 and 1", () => {
  const bad = MOBS.filter(
    (mob) =>
      mob.dropTable.length === 0 ||
      mob.dropTable.some((entry) => entry.chance <= 0 || entry.chance > 1 || entry.count < 1),
  );

  expect(bad.map((mob) => mob.name)).toEqual([]);
});

test("a Field rat always drops bones", () => {
  expect(MOBS[0]?.dropTable).toContainEqual({ item: "bones", chance: 1, count: 1 });
});
