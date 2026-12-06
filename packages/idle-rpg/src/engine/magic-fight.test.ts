import { expect, test } from "vitest";

import { emptySave, settle, startFight, startRefusalForFight } from "./engine";
import type { Save } from "./engine";
import { equip } from "./equipment";

const T0 = 1_000_000;

// A novice mage with an oak staff (Magic Power 4) kills a Field rat in 2857 ms, eating one
// shrimp and casting two runes (2857 / 2400, rounded up) per kill.
const KILL_MS = 2857;

function mage(items: Save["items"]): Save {
  return equip({ ...emptySave(), items: { "oak-staff": 1, ...items } }, "oak-staff", T0);
}

test("a Magic Fight burns runes and Food per kill, and its XP goes to Magic", () => {
  const started = startFight(
    mage({ "bronze-runes": 10, "cooked-shrimp": 10 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-runes",
  );

  const { save, completions } = settle(started, T0 + 3 * KILL_MS);

  expect(completions).toBe(3);
  expect(save.items["bronze-runes"]).toBe(4);
  expect(save.items["cooked-shrimp"]).toBe(7);
  expect(save.xp.magic).toBe(12);
  expect([save.xp.melee, save.xp.ranged]).toEqual([0, 0]);
});

test("a Magic Fight ends out of runes when they run out first", () => {
  const started = startFight(
    mage({ "bronze-runes": 5, "cooked-shrimp": 10 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-runes",
  );

  const { save } = settle(started, T0 + 10 * KILL_MS);

  expect(save.activeAction).toBeNull();
  expect(save.stopReason).toEqual({ kind: "out-of", item: "bronze-runes" });
});

test("arrows can't feed a staff, nor runes a bow", () => {
  const withStaff = mage({ "bronze-arrows": 10, "bronze-runes": 10, "cooked-shrimp": 10 });

  expect(startRefusalForFight(withStaff, "field-rat", "cooked-shrimp", "bronze-arrows")).toEqual({
    kind: "no-ammunition",
  });

  const withBow = equip(
    { ...withStaff, items: { ...withStaff.items, "oak-bow": 1 } },
    "oak-bow",
    T0,
  );

  expect(startRefusalForFight(withBow, "field-rat", "cooked-shrimp", "bronze-runes")).toEqual({
    kind: "no-ammunition",
  });
});
