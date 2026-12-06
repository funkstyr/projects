import { expect, test } from "vitest";

import type { Gear } from "../content/gear";
import { emptySave } from "../engine/engine";
import type { Save } from "../engine/engine";
import { xpForLevel } from "../progression/xp-curve";
import { attackStyle, combatStats, equipRefusal, wornTotals } from "./combat-stats";

const wearing = (equipment: Save["equipment"]): Save => ({ ...emptySave(), equipment });

test("with nothing equipped, the stats are the Combat Skill Levels alone", () => {
  expect(combatStats(emptySave())).toEqual({
    style: "melee",
    attack: 1,
    defence: 1,
    stamina: 1,
    power: 0,
    armour: 0,
  });
});

test("equipped Gear adds its Power and Armour", () => {
  const save = wearing({
    "main-hand": "iron-sword",
    "off-hand": "bronze-shield",
    head: "bronze-helmet",
    chest: "bronze-chestplate",
    legs: "bronze-legs",
  });

  expect(combatStats(save)).toMatchObject({ power: 8, armour: 3 + 2 + 4 + 3 });
});

test("a weapon below its Tier's Melee Level is refused with what it needs", () => {
  const save = { ...emptySave(), items: { "iron-sword": 1 } };

  expect(equipRefusal(save, "iron-sword")).toEqual({ kind: "level", skill: "melee", level: 15 });
});

test("a worn piece needs its Tier's Level in Defence, not Melee", () => {
  const save = {
    ...emptySave(),
    items: { "iron-helmet": 1 },
    xp: { ...emptySave().xp, melee: xpForLevel(15) },
  };

  expect(equipRefusal(save, "iron-helmet")).toEqual({
    kind: "level",
    skill: "defence",
    level: 15,
  });

  expect(
    equipRefusal({ ...save, xp: { ...save.xp, defence: xpForLevel(15) } }, "iron-helmet"),
  ).toBeNull();
});

test("Gear that isn't held can't be equipped", () => {
  expect(equipRefusal(emptySave(), "bronze-sword")).toEqual({ kind: "none-held" });
});

test("an empty main hand and a sword both fight with Melee", () => {
  expect(attackStyle({})).toBe("melee");
  expect(attackStyle({ "main-hand": "bronze-sword", "off-hand": "bronze-shield" })).toBe("melee");
});

test("the Melee level is the attack Level while fighting with Melee", () => {
  const save = { ...emptySave(), xp: { ...emptySave().xp, melee: xpForLevel(12) } };

  expect(combatStats(save)).toMatchObject({ style: "melee", attack: 12 });
});

test("a staff fights with Magic, at the Magic level, counting only Magic Power", () => {
  const save = {
    ...wearing({ "main-hand": "oak-staff", chest: "oak-robe", legs: "bronze-studded-chaps" }),
    xp: { ...emptySave().xp, melee: xpForLevel(30), ranged: xpForLevel(20), magic: xpForLevel(7) },
  };

  expect(attackStyle(save.equipment)).toBe("magic");
  expect(combatStats(save)).toMatchObject({ style: "magic", attack: 7, power: 6, armour: 4 });
});

test("a bow fights with Ranged, at the Ranged level, with the bow's and leathers' Power", () => {
  const save = {
    ...wearing({ "main-hand": "oak-bow", chest: "bronze-studded-body" }),
    xp: { ...emptySave().xp, melee: xpForLevel(30), ranged: xpForLevel(9) },
  };

  expect(attackStyle(save.equipment)).toBe("ranged");
  expect(combatStats(save)).toMatchObject({ style: "ranged", attack: 9, power: 6, armour: 3 });
});

// Hand-made pieces, so each style's Power can be checked apart.
const piece = (power: Gear["power"], armour: number): Gear => ({
  item: "bronze-helmet",
  slot: "head",
  tier: 1,
  rarity: "common",
  style: null,
  power,
  armour,
  requirement: { skill: "defence", level: 1 },
});

test("only Power for the active Attack Style counts; Armour counts whatever the style", () => {
  const worn = [piece({ melee: 4 }, 0), piece({ ranged: 7 }, 3), piece({ melee: 1, magic: 5 }, 2)];

  expect(wornTotals(worn, "melee")).toEqual({ power: 5, armour: 5 });
  expect(wornTotals(worn, "ranged")).toEqual({ power: 7, armour: 5 });
  expect(wornTotals(worn, "magic")).toEqual({ power: 5, armour: 5 });
});

test("a dagger in the off hand adds its Melee Power to the sword's", () => {
  const save = wearing({
    "main-hand": "bronze-sword",
    "off-hand": "bronze-dagger",
    boots: "bronze-boots",
  });

  expect(combatStats(save)).toMatchObject({ style: "melee", power: 6, armour: 2 });
});

test("jewellery Power counts in Melee, Ranged and Magic alike", () => {
  const jewels = {
    neck: "silver-amulet",
    "ring-one": "silver-ring",
    "ring-two": "silver-ring",
  } as const;

  for (const weapon of ["bronze-sword", "oak-bow", "oak-staff"] as const) {
    expect(combatStats(wearing({ ...jewels, "main-hand": weapon })).power).toBe(8);
  }
});
