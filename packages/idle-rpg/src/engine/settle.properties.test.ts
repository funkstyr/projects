import { array, assert, constantFrom, integer, oneof, property, record, tuple } from "fast-check";
import type { Arbitrary } from "fast-check";
import { describe, expect, it } from "vitest";

import type { Action } from "../content/action";
import { ACTIONS } from "../content/catalog";
import { FOOD_IDS } from "../content/food";
import { ITEM_IDS } from "../content/items";
import type { ItemId } from "../content/items";
import { MOB_IDS } from "../content/mobs";
import { SKILL_IDS } from "../content/skills";
import { xpForLevel } from "../progression/xp-curve";
import { emptySave, OFFLINE_CAP_MS, settle, startAction, startFight } from "./engine";
import type { Save } from "./engine";

// Settling a running Action or Fight, any Save the game could start one from: one settle
// credits what any split of the same time does, never more than the Offline Cap, never
// leaves a count below 0, and a clock set back changes nothing.

const START = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;

// Each Skill's XP, in SKILL_IDS order: up to about Level 60.
function xpFrom(values: ReadonlyArray<number>): Save["xp"] {
  const all = { ...emptySave().xp };

  for (const [index, id] of SKILL_IDS.entries()) {
    all[id] = values[index] ?? 0;
  }

  return all;
}

function itemsFrom(stacks: ReadonlyArray<readonly [ItemId, number]>): Save["items"] {
  const items: Partial<Record<ItemId, number>> = {};

  for (const [item, count] of stacks) {
    items[item] = (items[item] ?? 0) + count;
  }

  return items;
}

function saveHolding(held: Pick<Save, "xp" | "items" | "dropSeed">): Save {
  return { ...emptySave(), ...held };
}

// A Save holding some XP and Items; `maxXp` caps each Skill's XP.
function heldUpTo(maxXp: number): Arbitrary<Save> {
  return record({
    xp: tuple(...SKILL_IDS.map(() => integer({ min: 0, max: maxXp }))).map(xpFrom),
    items: array(tuple(constantFrom(...ITEM_IDS), integer({ min: 0, max: 400 })), {
      maxLength: 12,
    }).map(itemsFrom),
    dropSeed: integer({ min: 0, max: 2 ** 31 - 1 }),
  }).map(saveHolding);
}

// The Save, able to start `action`: its Level reached and `batches` of its inputs held.
function readyFor(save: Save, action: Action, batches: number): Save {
  const xp = { ...save.xp };
  const items: Partial<Record<ItemId, number>> = { ...save.items };

  xp[action.skill] = Math.max(xp[action.skill], xpForLevel(action.levelRequirement));

  for (const { item, count } of action.inputs) {
    items[item] = (items[item] ?? 0) + count * batches;
  }

  return { ...save, xp, items };
}

// A Save with an Action or a Fight running since START (or none, when a Fight can't start).
const running: Arbitrary<Save> = oneof(
  {
    weight: 1,
    arbitrary: tuple(
      heldUpTo(300_000),
      constantFrom(...ACTIONS),
      integer({ min: 0, max: 300 }),
    ).map(([save, action, batches]) =>
      startAction(readyFor(save, action, batches), action.id, START),
    ),
  },
  // Fights from low Levels with plenty of Food, so a batch crosses Level-ups that change
  // the time to kill and the Food per kill.
  {
    weight: 2,
    arbitrary: tuple(
      heldUpTo(5000),
      constantFrom(...MOB_IDS),
      constantFrom(...FOOD_IDS),
      integer({ min: 1, max: 3000 }),
    )
      .map(([save, mob, food, meals]) =>
        startFight({ ...save, items: { ...save.items, [food]: meals } }, mob, food, START),
      )
      // Only Fights that start: most Mobs are Too Strong at low Levels.
      .filter((save) => save.activeAction !== null),
  },
);

// Up to the Offline Cap, cut at up to six points: each settle's time, from the start.
const cuts = tuple(
  integer({ min: 0, max: OFFLINE_CAP_MS }),
  array(integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 6 }),
).map(([total, permilles]) => ({ total, times: cutTimes(total, permilles) }));

function cutTimes(total: number, permilles: ReadonlyArray<number>): Array<number> {
  const times = permilles.map((permille) => Math.floor((total * permille) / 1000));

  times.sort((a, b) => a - b);
  times.push(total);

  return times;
}

function runningSince(save: Save, since: number): Save {
  const active = save.activeAction;

  return active === null ? save : { ...save, activeAction: { ...active, lastSettledAt: since } };
}

function negativeCounts(save: Save): Array<string> {
  return [
    ...Object.entries(save.items).filter(([, count]) => count < 0),
    ...Object.entries(save.xp).filter(([, xp]) => xp < 0),
  ].map(([name, count]) => `${name} at ${String(count)}`);
}

describe("settle", () => {
  it("credits the same in one step as across any split within the Offline Cap", () => {
    assert(
      property(running, cuts, (save, { total, times }) => {
        const once = settle(save, START + total);
        let stepped = save;
        let completions = 0;

        for (const at of times) {
          const step = settle(stepped, START + at);

          stepped = step.save;
          completions += step.completions;
        }

        expect(stepped).toEqual(once.save);
        expect(completions).toBe(once.completions);
      }),
      { numRuns: 150 },
    );
  });

  it("credits only the last Offline Cap of a longer absence, and no count goes below 0", () => {
    assert(
      property(running, integer({ min: 0, max: 4 * OFFLINE_CAP_MS }), (save, away) => {
        const now = START + away;
        const after = settle(save, now);
        // The same Action, as if it had been running for exactly the Offline Cap.
        const capped = settle(runningSince(save, Math.max(START, now - OFFLINE_CAP_MS)), now);

        expect(negativeCounts(after.save)).toEqual([]);
        expect(after.completions).toBe(capped.completions);
        expect(after.save.items).toEqual(capped.save.items);
      }),
      { numRuns: 80 },
    );
  });

  it("changes nothing when the clock reads before the last settle", () => {
    assert(
      property(running, integer({ min: 1, max: 24 * HOUR }), (save, back) => {
        expect(settle(save, START - back).save).toBe(save);
      }),
      { numRuns: 80 },
    );
  });
});
