import { expect, test } from "vitest";

import { xpForLevel } from "../progression/xp-curve";
import { emptySave, OFFLINE_CAP_MS, settle, startFight, startRefusalForFight } from "./engine";
import type { Save } from "./engine";

const T0 = 1_000_000;

// A novice kills a Field rat in 6667 ms and eats one cooked shrimp per kill.
const RAT_KILL_MS = 6667;

function holding(items: Save["items"]): Save {
  return { ...emptySave(), items };
}

test("a new Save holds 0 XP in every Combat Skill", () => {
  const { xp } = emptySave();

  expect([xp.melee, xp.defence, xp.stamina]).toEqual([0, 0, 0]);
});

test("starting a Fight makes it the Active Action, with the Food it eats", () => {
  const save = startFight(holding({ "cooked-shrimp": 5 }), "field-rat", "cooked-shrimp", T0);

  expect(save.activeAction).toEqual({
    mob: "field-rat",
    food: "cooked-shrimp",
    startedAt: T0,
    lastSettledAt: T0,
  });
});

test("each kill eats Food and splits its XP across Melee, Defence and Stamina", () => {
  const started = startFight(holding({ "cooked-shrimp": 10 }), "field-rat", "cooked-shrimp", T0);

  const { save, completions } = settle(started, T0 + 3 * RAT_KILL_MS);

  expect(completions).toBe(3);
  expect(save.items["cooked-shrimp"]).toBe(7);
  expect([save.xp.melee, save.xp.defence, save.xp.stamina]).toEqual([12, 9, 9]);
});

test("a Fight ends out of its Food when the Food runs out", () => {
  const started = startFight(holding({ "cooked-shrimp": 2 }), "field-rat", "cooked-shrimp", T0);

  const { save, completions } = settle(started, T0 + 10 * RAT_KILL_MS);

  expect(completions).toBe(2);
  expect(save.activeAction).toBeNull();
  expect(save.stopReason).toEqual({ kind: "out-of", item: "cooked-shrimp" });
});

test("a Fight with none of the picked Food is refused and changes nothing", () => {
  const save = holding({ "cooked-trout": 5 });

  expect(startRefusalForFight(save, "field-rat", "cooked-shrimp")).toEqual({
    kind: "inputs",
    item: "cooked-shrimp",
  });

  expect(startFight(save, "field-rat", "cooked-shrimp", T0)).toBe(save);
});

test("a Fight is credited no more than the Offline Cap", () => {
  const started = startFight(
    holding({ "cooked-shrimp": 1_000_000 }),
    "field-rat",
    "cooked-shrimp",
    T0,
  );

  const { completions } = settle(started, T0 + 2 * OFFLINE_CAP_MS);

  expect(completions).toBe(settle(started, T0 + OFFLINE_CAP_MS).completions);
});

test("starting a Fight stops the running Action", () => {
  const mining = startFight(
    {
      ...holding({ "cooked-shrimp": 5 }),
      activeAction: { actionId: "mine-copper-ore", startedAt: T0, lastSettledAt: T0 },
    },
    "field-rat",
    "cooked-shrimp",
    T0 + 3000,
  );

  expect(mining.items["copper-ore"]).toBe(1);
  expect(mining.activeAction).toMatchObject({ mob: "field-rat" });
});

// Every Combat Skill at this Level.
function combatLevel(level: number, items: Save["items"]): Save {
  const xp = xpForLevel(level);

  return { ...holding(items), xp: { ...emptySave().xp, melee: xp, defence: xp, stamina: xp } };
}

test("a Fight against a Too Strong Mob is refused and changes nothing", () => {
  const novice = holding({ "cooked-shrimp": 50 });

  expect(startRefusalForFight(novice, "hill-ogre", "cooked-shrimp")).toEqual({
    kind: "too-strong",
  });
  expect(startFight(novice, "hill-ogre", "cooked-shrimp", T0)).toBe(novice);
});

test("a Fight is refused while the Food held won't last one kill", () => {
  // At Level 4 a Hedge goblin kill eats two cooked shrimp.
  const save = combatLevel(4, { "cooked-shrimp": 1 });

  expect(startRefusalForFight(save, "hedge-goblin", "cooked-shrimp")).toEqual({
    kind: "inputs",
    item: "cooked-shrimp",
  });
  expect(
    startRefusalForFight(
      { ...save, items: { "cooked-shrimp": 2 } },
      "hedge-goblin",
      "cooked-shrimp",
    ),
  ).toBeNull();
});
