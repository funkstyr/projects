import { expect, test } from "vitest";

import { ammunitionFor } from "./ammunition";
import { actionsForSkill, getAction } from "./catalog";
import { gearOf } from "./gear";
import { mobsIn } from "./mobs";

const ENCHANTING = actionsForSkill("enchanting");

test("Enchanting makes runes, a staff and three robes at each of the seven Tiers", () => {
  const made = ENCHANTING.flatMap((action) => action.outputs.map((output) => output.item));

  expect(ENCHANTING).toHaveLength(35);
  expect(made.filter((item) => item.endsWith("-runes"))).toHaveLength(7);
  expect(made.filter((item) => item.endsWith("-staff"))).toHaveLength(7);
  expect(made.filter((item) => /-(hood|robe|leggings)$/.test(item))).toHaveLength(21);
});

test("bronze runes, Enchanting's first Action, take essences and an oak log", () => {
  const runes = getAction("enchant-bronze-runes");

  expect(runes.levelRequirement).toBe(1);
  expect(runes.inputs).toEqual([
    { item: "essence", count: 2 },
    { item: "oak-log", count: 1 },
  ]);
  expect(runes.outputs).toEqual([{ item: "bronze-runes", count: 15 }]);
});

test("each Tier's staff is carved from its logs and bound with an essence", () => {
  expect(getAction("enchant-maple-staff")).toMatchObject({
    levelRequirement: 17,
    inputs: [
      { item: "maple-log", count: 3 },
      { item: "essence", count: 1 },
    ],
    outputs: [{ item: "maple-staff", count: 1 }],
  });
});

test("robes are woven from the Tier's logs and essences", () => {
  expect(getAction("enchant-yew-robe")).toMatchObject({
    levelRequirement: 37,
    inputs: [
      { item: "yew-log", count: 4 },
      { item: "essence", count: 3 },
    ],
    outputs: [{ item: "yew-robe", count: 1 }],
  });
});

test("robes are worn Gear with Armour and Magic Power, needing Defence", () => {
  expect(gearOf("maple-robe")).toEqual({
    item: "maple-robe",
    slot: "chest",
    tier: 2,
    rarity: "common",
    style: null,
    power: { magic: 4 },
    armour: 4,
    requirement: { skill: "defence", level: 15 },
  });
  expect(gearOf("oak-hood")).toMatchObject({ slot: "head", armour: 1 });
  expect(gearOf("oak-leggings")).toMatchObject({ slot: "legs", armour: 1 });
});

test("every enchanted runes is Magic Ammunition, not Gear", () => {
  const runes = ENCHANTING.flatMap((action) => action.outputs)
    .map((output) => output.item)
    .filter((item) => item.endsWith("-runes"));

  expect(runes).toHaveLength(7);
  expect(ammunitionFor("magic")).toEqual(runes);
  expect(runes.map(gearOf)).toEqual(runes.map(() => null));
});

test("every bronze Mob drops essences, the stronger ones more often", () => {
  const chances = mobsIn("bronze").map(
    (mob) => mob.dropTable.find((entry) => entry.item === "essence")?.chance ?? 0,
  );

  expect(chances.every((chance) => chance > 0)).toBe(true);
  expect(chances).toEqual(chances.toSorted((a, b) => a - b));
});
