import { type } from "arktype";
import { expect, test } from "vitest";

import { MAX_LEVEL } from "../progression/xp-curve";
import { ACTIONS, actionsForSkill } from "./catalog";
import { ITEM_IDS } from "./items";
import { MOBS } from "./mobs";
import { ACTION_SKILL_IDS, SKILL_IDS } from "./skills";

const itemStack = type({ item: type.enumerated(...ITEM_IDS), count: "number.integer > 0" });

const actionSchema = type({
  id: "string > 0",
  skill: type.enumerated(...SKILL_IDS),
  name: "string > 0",
  intervalMs: "number.integer > 0",
  xp: "number.integer > 0",
  levelRequirement: `1 <= number.integer <= ${MAX_LEVEL}`,
  inputs: itemStack.array(),
  outputs: itemStack.array().atLeastLength(1),
});

test("every Action in the catalog passes validation", () => {
  const invalid = ACTIONS.filter((action) => actionSchema(action) instanceof type.errors);

  expect(invalid.map((action) => action.id)).toEqual([]);
});

test("Action ids are unique", () => {
  const ids = ACTIONS.map((action) => action.id);

  expect(new Set(ids).size).toBe(ids.length);
});

// Every Item and the lowest Level it can be had at: an Action's Level Requirement, or the
// Level of a Mob that drops it (hides come only from Drop Tables).
const PRODUCERS: ReadonlyArray<{ item: string; level: number }> = [
  ...ACTIONS.flatMap((action) =>
    action.outputs.map(({ item }) => ({ item, level: action.levelRequirement })),
  ),
  ...MOBS.flatMap((mob) => mob.dropTable.map(({ item }) => ({ item, level: mob.level }))),
];

test("every input Item is produced by some Action or Drop Table", () => {
  const produced = new Set(PRODUCERS.map(({ item }) => item));

  const unproduced = ACTIONS.flatMap((action) => action.inputs.map((s) => s.item)).filter(
    (item) => !produced.has(item),
  );

  expect(unproduced).toEqual([]);
});

test("every Action Skill has at least one Action at Level 1", () => {
  const withoutStarter = ACTION_SKILL_IDS.filter(
    (skill) => !ACTIONS.some((a) => a.skill === skill && a.levelRequirement === 1),
  );

  expect(withoutStarter).toEqual([]);
});

test("every input can be produced at or below the Level of the Action that needs it", () => {
  const blocked = ACTIONS.flatMap((action) =>
    action.inputs
      .filter(
        ({ item }) =>
          !PRODUCERS.some(
            (producer) => producer.item === item && producer.level <= action.levelRequirement,
          ),
      )
      .map(({ item }) => `${action.id} needs ${item}`),
  );

  expect(blocked).toEqual([]);
});

test("an Action taking one each of several Items makes one output per Item", () => {
  const mismatched = ACTIONS.filter(
    (action) =>
      action.inputs.length > 1 &&
      action.inputs.every((input) => input.count === 1) &&
      action.outputs[0]?.count !== action.inputs.length,
  ).map((action) => action.id);

  expect(mismatched).toEqual([]);
});

function levelsFor(skill: string): ReadonlyArray<number> {
  return [
    ...new Set(ACTIONS.filter((a) => a.skill === skill).map((a) => a.levelRequirement)),
  ].toSorted((a, b) => a - b);
}

test("each Skill has Actions at every Tier Level", () => {
  expect(levelsFor("mining")).toEqual([1, 10, 15, 22, 30, 45, 60, 75, 90]);
  expect(levelsFor("fishing")).toEqual([1, 8, 15, 22, 30, 40, 50, 62, 75, 88]);
  expect(levelsFor("woodcutting")).toEqual([1, 10, 15, 22, 30, 45, 60, 75, 90]);
  expect(levelsFor("cooking")).toEqual([1, 8, 15, 22, 30, 40, 50, 62, 75, 88]);
  expect(levelsFor("enchanting")).toEqual(levelsFor("fletching"));
  expect(levelsFor("fletching")).toEqual([
    1, 3, 4, 6, 8, 15, 17, 18, 20, 22, 30, 32, 33, 35, 37, 45, 47, 48, 50, 52, 60, 62, 63, 65, 67,
    75, 77, 78, 80, 82, 90, 92, 93, 95, 97,
  ]);
  expect(ACTIONS.filter((a) => a.id.startsWith("smelt-")).map((a) => a.levelRequirement)).toEqual([
    1, 10, 15, 22, 30, 45, 60, 75, 90,
  ]);
});

const TREES = actionsForSkill("woodcutting");

test("Woodcutting has ten trees, each chopping one log of its own and nothing else", () => {
  const logs = TREES.map((tree) => tree.outputs.map((s) => s.item));

  expect(TREES).toHaveLength(10);
  expect(TREES.every((tree) => tree.skill === "woodcutting" && tree.inputs.length === 0)).toBe(
    true,
  );
  expect(logs.every((out) => out.length === 1)).toBe(true);
  expect(new Set(logs.flat()).size).toBe(TREES.length);
  expect(TREES.every((tree) => tree.outputs[0]?.count === 1)).toBe(true);
});

// A tree's [Level Requirement, interval, XP]; trees sharing a Level are equals.
const climb = TREES.map((tree) => [tree.levelRequirement, tree.intervalMs, tree.xp] as const);

test("higher Woodcutting trees need a higher Level, take longer and give more XP", () => {
  const steps = climb.slice(1).map(([level, ms, xp], i) => {
    const [prevLevel, prevMs, prevXp] = climb[i] ?? [0, 0, 0];

    return level === prevLevel ? ms === prevMs && xp === prevXp : ms > prevMs && xp > prevXp;
  });

  expect(climb[0]).toEqual([1, 3000, 5]);
  expect(climb.map(([level]) => level)).toEqual(
    climb.map(([level]) => level).toSorted((a, b) => a - b),
  );
  expect(steps.every(Boolean)).toBe(true);
  expect(climb.at(-1)?.[1]).toBe(9000);
});
