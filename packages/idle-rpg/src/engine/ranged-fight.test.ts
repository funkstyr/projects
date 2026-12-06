import { expect, test } from "vitest";

import { xpForLevel } from "../progression/xp-curve";
import { emptySave, settle, startFight, startRefusalForFight } from "./engine";
import type { Save } from "./engine";
import { equip, equipChangeRefusal } from "./equipment";

const T0 = 1_000_000;

// A novice archer with an oak bow (Ranged Power 4) kills a Field rat in 2857 ms, eating
// one shrimp and loosing two arrows (2857 / 2400, rounded up) per kill.
const KILL_MS = 2857;

function archer(items: Save["items"]): Save {
  return equip({ ...emptySave(), items: { "oak-bow": 1, ...items } }, "oak-bow", T0);
}

test("a Ranged Fight records its Ammunition", () => {
  const save = startFight(
    archer({ "bronze-arrows": 10, "cooked-shrimp": 5 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  expect(save.activeAction).toEqual({
    mob: "field-rat",
    food: "cooked-shrimp",
    ammo: "bronze-arrows",
    startedAt: T0,
    lastSettledAt: T0,
  });
});

test("a Ranged Fight burns arrows and Food per kill, and its XP goes to Ranged, not Melee", () => {
  const started = startFight(
    archer({ "bronze-arrows": 10, "cooked-shrimp": 10 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  const { save, completions } = settle(started, T0 + 3 * KILL_MS);

  expect(completions).toBe(3);
  expect(save.items["bronze-arrows"]).toBe(4);
  expect(save.items["cooked-shrimp"]).toBe(7);
  expect(save.xp.ranged).toBeGreaterThan(0);
  expect(save.xp.melee).toBe(0);
  expect(save.xp.defence).toBeGreaterThan(0);
});

test("a Ranged Fight ends out of arrows when they run out before the Food", () => {
  const started = startFight(
    archer({ "bronze-arrows": 5, "cooked-shrimp": 10 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  const { save, completions } = settle(started, T0 + 10 * KILL_MS);

  expect(completions).toBe(2);
  expect(save.activeAction).toBeNull();
  expect(save.stopReason).toEqual({ kind: "out-of", item: "bronze-arrows" });
});

test("a Ranged Fight ends out of Food when it runs out before the arrows", () => {
  const started = startFight(
    archer({ "bronze-arrows": 50, "cooked-shrimp": 2 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  const { save } = settle(started, T0 + 10 * KILL_MS);

  expect(save.stopReason).toEqual({ kind: "out-of", item: "cooked-shrimp" });
  expect(save.items["bronze-arrows"]).toBe(46);
});

test("one long Ranged batch burns exactly the arrows many short ones do, across Level-ups", () => {
  const started = startFight(
    archer({ "bronze-arrows": 5000, "cooked-shrimp": 5000 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  const end = T0 + 6 * 60 * 60 * 1000;
  const long = settle(started, end).save;

  let short = started;

  for (let now = T0; now < end; now += 7 * 60 * 1000) {
    short = settle(short, now).save;
  }

  short = settle(short, end).save;

  expect(long.xp.ranged).toBeGreaterThan(xpForLevel(5));
  expect(short).toEqual(long);
});

test("a Ranged Fight with no Ammunition picked is refused", () => {
  const save = archer({ "bronze-arrows": 10, "cooked-shrimp": 5 });

  expect(startRefusalForFight(save, "field-rat", "cooked-shrimp")).toEqual({
    kind: "no-ammunition",
  });
  expect(startFight(save, "field-rat", "cooked-shrimp", T0)).toBe(save);
});

test("a Ranged Fight with too few arrows for one kill is refused", () => {
  const save = archer({ "bronze-arrows": 1, "cooked-shrimp": 5 });

  expect(startRefusalForFight(save, "field-rat", "cooked-shrimp", "bronze-arrows")).toEqual({
    kind: "inputs",
    item: "bronze-arrows",
  });
  expect(startFight(save, "field-rat", "cooked-shrimp", T0, "bronze-arrows")).toBe(save);
});

test("a Melee Fight needs no Ammunition", () => {
  const save = { ...emptySave(), items: { "cooked-shrimp": 5 } };

  expect(startRefusalForFight(save, "field-rat", "cooked-shrimp")).toBeNull();
});

test("swapping to a bow mid-Fight is refused when the Fight has no Ammunition", () => {
  const fighting = startFight(
    { ...emptySave(), items: { "oak-bow": 1, "cooked-shrimp": 10 } },
    "field-rat",
    "cooked-shrimp",
    T0,
  );

  expect(equipChangeRefusal(fighting, "oak-bow")).toEqual({ kind: "no-ammunition" });
  expect(equip(fighting, "oak-bow", T0 + 1000)).toBe(fighting);
});

// At Ranged 20 and Defence 15 a Wild boar takes one arrow a kill with a maple bow, two with
// an oak bow.
test("swapping to a weaker bow mid-Fight is refused when the arrows left can't pay for a kill", () => {
  const trained = {
    ...emptySave(),
    xp: { ...emptySave().xp, ranged: xpForLevel(20), defence: xpForLevel(15) },
    items: { "maple-bow": 1, "oak-bow": 1, "bronze-arrows": 1, "cooked-shrimp": 10 },
  };

  const fighting = startFight(
    equip(trained, "maple-bow", T0),
    "wild-boar",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  expect(fighting.activeAction).not.toBeNull();
  expect(equipChangeRefusal(fighting, "oak-bow")).toEqual({
    kind: "inputs",
    item: "bronze-arrows",
  });
  expect(equip(fighting, "oak-bow", T0 + 1000)).toBe(fighting);
});

test("a swap to a sword mid-Fight keeps the Fight, which needs no arrows any more", () => {
  const fighting = startFight(
    archer({ "bronze-sword": 1, "bronze-arrows": 10, "cooked-shrimp": 10 }),
    "field-rat",
    "cooked-shrimp",
    T0,
    "bronze-arrows",
  );

  const swapped = equip(fighting, "bronze-sword", T0);

  expect(swapped.equipment["main-hand"]).toBe("bronze-sword");

  const { save } = settle(swapped, T0 + 60_000);

  expect(save.items["bronze-arrows"]).toBe(10);
  expect(save.xp.melee).toBeGreaterThan(0);
});
