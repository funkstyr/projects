import { expect, test } from "vitest";

import { xpForLevel } from "../progression/xp-curve";
import { emptySave, settle, startFight } from "./engine";
import type { Save } from "./engine";
import { equip, unequip, unequipRefusal } from "./equipment";

const T0 = 1_000_000;

const holding = (items: Save["items"]): Save => ({ ...emptySave(), items });

const atLevel = (save: Save, level: number): Save => ({
  ...save,
  xp: {
    ...save.xp,
    melee: xpForLevel(level),
    defence: xpForLevel(level),
    stamina: xpForLevel(level),
  },
});

test("equipping moves one unit from the stack into its slot", () => {
  const save = equip(holding({ "bronze-sword": 2 }), "bronze-sword", T0);

  expect(save.items["bronze-sword"]).toBe(1);
  expect(save.equipment).toEqual({ "main-hand": "bronze-sword" });
});

test("unequipping puts the piece back on its stack and empties the slot", () => {
  const worn = equip(holding({ "bronze-helmet": 1 }), "bronze-helmet", T0);
  const save = unequip(worn, "head", T0);

  expect(save.items["bronze-helmet"]).toBe(1);
  expect(save.equipment).toEqual({});
});

test("equipping over a worn piece returns the old one to its stack", () => {
  const worn = equip(
    atLevel(holding({ "bronze-sword": 1, "iron-sword": 1 }), 15),
    "bronze-sword",
    T0,
  );

  const save = equip(worn, "iron-sword", T0);

  expect(save.equipment["main-hand"]).toBe("iron-sword");
  expect(save.items).toEqual({ "bronze-sword": 1, "iron-sword": 0 });
});

test("equipping a dagger fills the off hand and returns a worn shield to its stack", () => {
  const shielded = equip(
    atLevel(holding({ "bronze-shield": 1, "bronze-dagger": 1 }), 1),
    "bronze-shield",
    T0,
  );

  const save = equip(shielded, "bronze-dagger", T0);

  expect(save.equipment).toEqual({ "off-hand": "bronze-dagger" });
  expect(save.items).toMatchObject({ "bronze-shield": 1, "bronze-dagger": 0 });
});

test("a refused equip changes nothing", () => {
  const save = holding({ "iron-sword": 1 });

  expect(equip(save, "iron-sword", T0)).toBe(save);
  expect(equip(save, "bronze-sword", T0)).toBe(save);
  expect(equip(save, "copper-ore", T0)).toBe(save);
});

test("unequipping an empty slot changes nothing", () => {
  const save = emptySave();

  expect(unequip(save, "legs", T0)).toBe(save);
});

// At Level 5 a Hedge goblin takes 5375 ms and 2 shrimp a kill bare-handed, and 3420 ms
// and 1 shrimp with a bronze sword.
test("equipping mid-Fight settles first, then kills at the sword's pace and Food cost", () => {
  const fighting = startFight(
    atLevel(holding({ "bronze-sword": 1, "cooked-shrimp": 20 }), 5),
    "hedge-goblin",
    "cooked-shrimp",
    T0,
  );

  const armed = equip(fighting, "bronze-sword", T0 + 6000);

  expect(armed.items["cooked-shrimp"]).toBe(18);
  expect(armed.activeAction?.lastSettledAt).toBe(T0 + 5375);

  const { save, completions } = settle(armed, T0 + 5375 + 2 * 3420);

  expect(completions).toBe(2);
  expect(save.items["cooked-shrimp"]).toBe(16);
});

// A bronze sword is what keeps a Hedge goblin from being Too Strong at Level 1.
test("taking off Gear that a running Fight needs is refused, so the Fight never turns Too Strong", () => {
  const armed = equip(holding({ "bronze-sword": 1, "cooked-shrimp": 20 }), "bronze-sword", T0);
  const fighting = startFight(armed, "hedge-goblin", "cooked-shrimp", T0);

  expect(fighting.activeAction).not.toBeNull();
  expect(unequipRefusal(fighting, "main-hand")).toEqual({ kind: "too-strong" });
  expect(unequip(fighting, "main-hand", T0 + 1000)).toBe(fighting);
  expect(unequip(armed, "main-hand", T0)).not.toBe(armed);
});
