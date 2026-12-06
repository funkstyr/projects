import { expect, test } from "vitest";

import { xpForLevel } from "../progression/xp-curve";
import { emptySave, OFFLINE_CAP_MS, settle, startFight } from "./engine";
import type { Save, SettleResult } from "./engine";

const T0 = 1_000_000;

// A novice kills a Field rat in 6667 ms for 4 Melee XP; at Melee 2 it takes 5000 ms.
const RAT_KILL_MS = 6667;
const RAT_KILL_MS_AT_MELEE_2 = 5000;
const RAT_MELEE_XP = 4;

// Shorter than any kill, so each small step credits at most one.
const STEP_MS = 1000;

function fighting(items: Save["items"], xp: Partial<Save["xp"]> = {}): Save {
  const save = { ...emptySave(), xp: { ...emptySave().xp, ...xp }, items };

  return startFight(save, "field-rat", "cooked-shrimp", T0);
}

// The same window settled the way an open tab does: many small batches.
function settleInSteps(save: Save, until: number): SettleResult {
  let current = save;
  let completions = 0;

  for (let now = T0 + STEP_MS; now <= until; now += STEP_MS) {
    const result = settle(current, now);

    current = result.save;

    completions += result.completions;
  }

  return { save: settle(current, until).save, completions };
}

test("after a Level-up mid-batch, the next kill takes the new, shorter time", () => {
  const started = fighting({ "cooked-shrimp": 10 }, { melee: xpForLevel(2) - RAT_MELEE_XP });

  const { completions } = settle(started, T0 + RAT_KILL_MS + RAT_KILL_MS_AT_MELEE_2);

  expect(completions).toBe(2);
});

test("one long batch across Level-ups credits what many small batches would", () => {
  const started = fighting({ "cooked-shrimp": 10_000 });
  const until = T0 + 2 * 60 * 60 * 1000;

  const once = settle(started, until);
  const stepped = settleInSteps(started, until);

  expect(once.save.xp.melee).toBeGreaterThan(xpForLevel(10));
  expect(once.completions).toBe(stepped.completions);
  expect(once.save).toEqual(stepped.save);
});

test("a long batch that runs out of Food mid-way ends exactly where small batches do", () => {
  const started = fighting({ "cooked-shrimp": 150 });
  const until = T0 + 4 * 60 * 60 * 1000;

  const once = settle(started, until);
  const stepped = settleInSteps(started, until);

  expect(once.save.stopReason).toEqual({ kind: "out-of", item: "cooked-shrimp" });
  expect(once.completions).toBe(stepped.completions);
  expect(once.save).toEqual(stepped.save);
});

test("a batch past the Offline Cap credits only the capped window, across Level-ups", () => {
  const items = { "cooked-shrimp": 1_000_000 };
  const until = T0 + OFFLINE_CAP_MS + 60 * 60 * 1000;
  const capStart = until - OFFLINE_CAP_MS;

  const capped = settle(fighting(items), until);

  const fromCap = settle(
    startFight({ ...emptySave(), items }, "field-rat", "cooked-shrimp", capStart),
    until,
  );

  expect(capped.completions).toBe(fromCap.completions);
  expect(capped.save.xp).toEqual(fromCap.save.xp);
  expect(capped.save.items).toEqual(fromCap.save.items);
});
