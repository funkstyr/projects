import { expect, test } from "vitest";

import { ammunitionFor } from "./ammunition";
import { actionsForSkill, getAction } from "./catalog";
import { gearOf } from "./gear";

const FLETCHING = actionsForSkill("fletching");

test("Fletching makes arrows, a bow and three leathers at each of the seven Tiers", () => {
  const made = FLETCHING.flatMap((action) => action.outputs.map((output) => output.item));

  expect(FLETCHING).toHaveLength(35);
  expect(made.filter((item) => item.endsWith("-arrows"))).toHaveLength(7);
  expect(made.filter((item) => item.endsWith("-bow"))).toHaveLength(7);
  expect(made.filter((item) => item.includes("-studded-"))).toHaveLength(21);
});

test("bronze arrows, Fletching's first Action, take a bronze bar and oak logs", () => {
  const arrows = getAction("fletch-bronze-arrows");

  expect(arrows.levelRequirement).toBe(1);
  expect(arrows.inputs).toEqual([
    { item: "bronze-bar", count: 1 },
    { item: "oak-log", count: 2 },
  ]);
  expect(arrows.outputs).toEqual([{ item: "bronze-arrows", count: 15 }]);
});

test("each Tier's bow is fletched from the logs Woodcutting reaches at that Tier", () => {
  expect(getAction("fletch-maple-bow")).toMatchObject({
    levelRequirement: 17,
    inputs: [{ item: "maple-log", count: 3 }],
    outputs: [{ item: "maple-bow", count: 1 }],
  });
  expect(getAction("fletch-starwood-bow").levelRequirement).toBe(92);
});

test("leathers are stitched from hides, studded with the Tier's bar", () => {
  expect(getAction("fletch-steel-studded-body")).toMatchObject({
    levelRequirement: 37,
    inputs: [
      { item: "hide", count: 4 },
      { item: "steel-bar", count: 1 },
    ],
  });
});

test("later Tiers' Fletching takes longer and gives more XP", () => {
  const arrows = FLETCHING.filter((action) => action.id.endsWith("-arrows"));

  const ms = arrows.map((action) => action.intervalMs);
  const xp = arrows.map((action) => action.xp);

  expect(ms).toEqual(ms.toSorted((a, b) => a - b));
  expect(xp).toEqual(xp.toSorted((a, b) => a - b));
  expect(new Set(xp).size).toBe(7);
});

test("leathers are worn Gear with Armour and Ranged Power, needing Defence", () => {
  expect(gearOf("iron-studded-body")).toEqual({
    item: "iron-studded-body",
    slot: "chest",
    tier: 2,
    rarity: "common",
    style: null,
    power: { ranged: 4 },
    armour: 6,
    requirement: { skill: "defence", level: 15 },
  });
  expect(gearOf("bronze-studded-cowl")).toMatchObject({ slot: "head", armour: 1 });
  expect(gearOf("bronze-studded-chaps")).toMatchObject({ slot: "legs", armour: 2 });
});

test("every fletched arrows is Ranged Ammunition, not Gear", () => {
  const arrows = FLETCHING.flatMap((action) => action.outputs)
    .map((output) => output.item)
    .filter((item) => item.endsWith("-arrows"));

  expect(arrows).toHaveLength(7);
  expect(ammunitionFor("ranged")).toEqual(arrows);
  expect(arrows.map(gearOf)).toEqual(arrows.map(() => null));
});
