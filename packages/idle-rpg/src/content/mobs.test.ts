import { expect, test } from "vitest";

import { fightPlan } from "../combat/fight-math";
import { FOOD_HEAL } from "./food";
import { AREAS, MOB_IDS, MOBS, mobsIn } from "./mobs";
import type { Mob } from "./mobs";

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

test("the Areas run in Tier order, bronze then iron", () => {
  expect(AREAS).toEqual(["bronze", "iron"]);
});

test("the bronze Area holds five Mobs, weakest first, across Levels 1 to 14", () => {
  expect(mobsIn("bronze").map((mob) => mob.level)).toEqual([1, 4, 7, 10, 14]);
});

test("the iron Area holds five Mobs, weakest first, across the iron Tier's Levels 15 to 29", () => {
  const levels = mobsIn("iron").map((mob) => mob.level);

  expect(levels).toHaveLength(5);
  expect(levels).toEqual(levels.toSorted((a, b) => a - b));
  expect(levels[0]).toBe(15);
  expect(levels.at(-1)).toBeLessThan(30);
});

test("every Mob, across Areas, is stronger than the one before", () => {
  const levels = MOBS.map((mob) => mob.level);

  expect(levels).toEqual(levels.toSorted((a, b) => a - b));
  expect(new Set(levels).size).toBe(levels.length);
});

test("a player with every Combat Skill at a Mob's Level can fight it", () => {
  const tooStrong = MOBS.filter((mob) => fightPlan(atLevel(mob.level), mob, SHRIMP).tooStrong);

  expect(tooStrong.map((mob) => mob.name)).toEqual([]);
});

test("every Mob is Too Strong at the Level of the Mob before it, across Areas too", () => {
  const fightable = MOBS.slice(1).filter(
    (mob, index) => !fightPlan(atLevel(MOBS[index]?.level ?? 1), mob, SHRIMP).tooStrong,
  );

  expect(fightable.map((mob) => mob.name)).toEqual([]);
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

// How many of an Item one kill of this Mob drops, on average.
function expected(mob: Mob, item: string): number {
  return mob.dropTable
    .filter((entry) => entry.item === item)
    .reduce((sum, entry) => sum + entry.chance * entry.count, 0);
}

test("the iron Mobs drop bones, hides, essences and gems, more than bronze's strongest", () => {
  const ogre = MOBS.find((mob) => mob.id === "hill-ogre");

  for (const mob of mobsIn("iron")) {
    for (const item of ["bones", "hide", "essence", "gem"]) {
      expect(expected(mob, item), `${mob.name} ${item}`).toBeGreaterThanOrEqual(
        ogre === undefined ? 1 : expected(ogre, item),
      );
    }
  }
});

test("a Field rat always drops bones", () => {
  expect(MOBS[0]?.dropTable).toContainEqual({ item: "bones", chance: 1, count: 1 });
});
