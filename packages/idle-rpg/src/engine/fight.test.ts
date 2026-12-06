import { expect, test } from "vitest";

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
  expect([save.xp.melee, save.xp.defence, save.xp.stamina]).toEqual([18, 6, 6]);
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

  expect(completions).toBe(Math.floor(OFFLINE_CAP_MS / RAT_KILL_MS));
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
