import { expect, test } from "vitest";

import { ACTIONS } from "./catalog";
import { EQUIPMENT_SLOTS, GEAR, gearOf } from "./gear";
import { TOOLS } from "./tools";

const COMBAT_PIECES = [
  "sword",
  "dagger",
  "shield",
  "helmet",
  "shoulders",
  "chestplate",
  "wrists",
  "legs",
  "boots",
];

const smithedCombatPieces = ACTIONS.filter((action) => action.skill === "smithing")
  .flatMap((action) => action.outputs.map((output) => output.item))
  .filter((item) => COMBAT_PIECES.some((piece) => item.endsWith(`-${piece}`)));

test("every smithed weapon and armour piece is Gear, nine pieces in each of seven Tiers", () => {
  expect(smithedCombatPieces).toHaveLength(63);
  expect(smithedCombatPieces.filter((item) => gearOf(item) === null)).toEqual([]);
});

test("a sword is a main-hand weapon with Power that needs its Tier's Level in Melee", () => {
  expect(gearOf("iron-sword")).toEqual({
    item: "iron-sword",
    slot: "main-hand",
    tier: 2,
    rarity: "common",
    style: "melee",
    power: { melee: 8 },
    armour: 0,
    requirement: { skill: "melee", level: 15 },
  });
});

test("a dagger is off-hand Gear with Melee Power that needs its Tier's Level in Melee", () => {
  expect(gearOf("iron-dagger")).toEqual({
    item: "iron-dagger",
    slot: "off-hand",
    tier: 2,
    rarity: "common",
    style: null,
    power: { melee: 4 },
    armour: 0,
    requirement: { skill: "melee", level: 15 },
  });
});

test("smithed shoulders, wrists and boots are Armour that needs Defence", () => {
  expect(gearOf("steel-shoulders")).toMatchObject({
    slot: "shoulders",
    power: {},
    armour: 6,
    requirement: { skill: "defence", level: 30 },
  });
  expect(gearOf("bronze-wrists")).toMatchObject({ slot: "wrists", armour: 1 });
  expect(gearOf("iron-boots")).toMatchObject({ slot: "boots", armour: 4 });
});

test("there are 12 Equipment Slots", () => {
  expect(EQUIPMENT_SLOTS).toEqual([
    "main-hand",
    "off-hand",
    "head",
    "shoulders",
    "chest",
    "wrists",
    "legs",
    "boots",
    "neck",
    "ring-one",
    "ring-two",
    "trinket",
  ]);
});

test("a staff is a main-hand weapon with Magic Power that needs its Tier's Level in Magic", () => {
  expect(gearOf("yew-staff")).toEqual({
    item: "yew-staff",
    slot: "main-hand",
    tier: 3,
    rarity: "common",
    style: "magic",
    power: { magic: 12 },
    armour: 0,
    requirement: { skill: "magic", level: 30 },
  });
});

test("a bow is a main-hand weapon with Ranged Power that needs its Tier's Level in Ranged", () => {
  expect(gearOf("maple-bow")).toEqual({
    item: "maple-bow",
    slot: "main-hand",
    tier: 2,
    rarity: "common",
    style: "ranged",
    power: { ranged: 8 },
    armour: 0,
    requirement: { skill: "ranged", level: 15 },
  });
});

test("worn pieces have Armour and need their Tier's Level in Defence", () => {
  expect(gearOf("steel-shield")).toMatchObject({
    slot: "off-hand",
    style: null,
    power: {},
    armour: 9,
  });
  expect(gearOf("bronze-helmet")).toMatchObject({ slot: "head", armour: 2 });
  expect(gearOf("mithril-chestplate")).toMatchObject({ slot: "chest", armour: 16 });
  expect(gearOf("starmetal-legs")).toMatchObject({
    slot: "legs",
    armour: 21,
    requirement: { skill: "defence", level: 90 },
  });
});

test("each smithed piece gets strictly better with every Tier", () => {
  for (const piece of COMBAT_PIECES) {
    const stats = GEAR.filter((gear) => gear.item.endsWith(`-${piece}`)).map(
      (gear) => (gear.power.melee ?? 0) + gear.armour,
    );

    expect(stats).toHaveLength(7);
    expect(stats).toEqual(stats.toSorted((a, b) => a - b));
    expect(new Set(stats).size).toBe(7);
  }
});

test("Tools are never Gear, so have no slot or Equip Requirement", () => {
  expect(TOOLS.filter((tool) => gearOf(tool.item) !== null)).toEqual([]);
});

test("ores, bars and Food are not Gear", () => {
  expect(gearOf("copper-ore")).toBeNull();
  expect(gearOf("bronze-bar")).toBeNull();
  expect(gearOf("cooked-shrimp")).toBeNull();
});

test("each leather piece gets strictly better with every Tier", () => {
  for (const piece of ["cowl", "body", "chaps"]) {
    const stats = GEAR.filter((gear) => gear.item.endsWith(`-studded-${piece}`)).map(
      (gear) => (gear.power.ranged ?? 0) + gear.armour,
    );

    expect(stats).toHaveLength(7);
    expect(stats).toEqual(stats.toSorted((a, b) => a - b));
    expect(new Set(stats).size).toBe(7);
  }
});

test("each robe piece gets strictly better with every Tier", () => {
  for (const piece of ["hood", "robe", "leggings"]) {
    const stats = GEAR.filter((gear) => gear.item.endsWith(`-${piece}`)).map(
      (gear) => (gear.power.magic ?? 0) + gear.armour,
    );

    expect(stats).toHaveLength(7);
    expect(stats).toEqual(stats.toSorted((a, b) => a - b));
    expect(new Set(stats).size).toBe(7);
  }
});
