import { expect, test } from "vitest";

import { emptySave, settle, startAction, startFight } from "./engine";
import type { Save } from "./engine";

const T0 = 1_000_000;

// A novice kills a Field rat in 6667 ms; every kill drops one bones, and sometimes a hide.
const RAT_KILL_MS = 6667;

function fighting(seed: number): Save {
  const save = { ...emptySave(), dropSeed: seed, items: { "cooked-shrimp": 500 } };

  return startFight(save, "field-rat", "cooked-shrimp", T0);
}

test("every kill rolls its Mob's Drop Table and advances the roll counter", () => {
  const { save, completions } = settle(fighting(7), T0 + 40 * RAT_KILL_MS);

  expect(completions).toBeGreaterThanOrEqual(40);
  expect(save.items.bones).toBe(completions);
  expect(save.items.hide).toBeGreaterThan(0);
  expect(save.dropCounter).toBe(completions);
});

test("one big settle grants exactly the drops many small settles do", () => {
  const until = T0 + 60 * 60 * 1000;

  const once = settle(fighting(99), until).save;

  let stepped = fighting(99);

  for (let now = T0 + 1000; now <= until; now += 1000) {
    stepped = settle(stepped, now).save;
  }

  expect(once.items.hide).toBeGreaterThan(0);
  expect(once.items).toEqual(stepped.items);
  expect(once.dropCounter).toBe(stepped.dropCounter);
});

test("the same kills with another seed drop differently", () => {
  const until = T0 + 60 * 60 * 1000;

  expect(settle(fighting(1), until).save.items.hide).not.toBe(
    settle(fighting(2), until).save.items.hide,
  );
});

test("gathering and crafting Actions never roll", () => {
  const save = { ...emptySave(), dropCounter: 5, items: { "raw-shrimp": 10 } };

  const mined = settle(startAction(save, "mine-copper-ore", T0), T0 + 60_000).save;
  const cooked = settle(startAction(save, "cook-shrimp", T0), T0 + 60_000).save;

  expect(mined.dropCounter).toBe(5);
  expect(cooked.dropCounter).toBe(5);
  expect([mined.items.bones, cooked.items.hide]).toEqual([undefined, undefined]);
});
