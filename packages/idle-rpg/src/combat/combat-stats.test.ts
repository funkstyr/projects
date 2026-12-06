import { expect, test } from "vitest";

import { emptySave } from "../engine/engine";
import type { Save } from "../engine/engine";
import { xpForLevel } from "../progression/xp-curve";
import { combatStats, equipRefusal } from "./combat-stats";

const wearing = (equipment: Save["equipment"]): Save => ({ ...emptySave(), equipment });

test("with nothing equipped, the stats are the Combat Skill Levels alone", () => {
  expect(combatStats(emptySave())).toEqual({
    melee: 1,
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
