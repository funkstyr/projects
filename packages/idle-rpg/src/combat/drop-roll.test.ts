import { expect, test } from "vitest";

import { rollDrops } from "./drop-roll";
import type { DropTable } from "./drop-roll";

const TABLE: DropTable = [
  { item: "bones", chance: 1, count: 1 },
  { item: "hide", chance: 0.25, count: 2 },
];

const ROLLS = 20_000;

test("the same seed and counter give the same drops", () => {
  expect(rollDrops(42, 7, TABLE)).toEqual(rollDrops(42, 7, TABLE));
});

test("each roll advances the counter by one, whatever it drops", () => {
  expect(rollDrops(42, 7, TABLE).counter).toBe(8);
  expect(rollDrops(42, 7, []).counter).toBe(8);
});

test("over many rolls each drop comes up about as often as its chance", () => {
  let hides = 0;
  let bones = 0;

  for (let counter = 0; counter < ROLLS; counter++) {
    for (const drop of rollDrops(1234, counter, TABLE).drops) {
      if (drop.item === "hide") {
        hides += drop.count / 2;
      } else {
        bones += drop.count;
      }
    }
  }

  expect(bones).toBe(ROLLS);
  expect(Math.abs(hides / ROLLS - 0.25)).toBeLessThan(0.01);
});

// How many drops each of 64 rolls gives with this seed.
function dropCounts(seed: number): ReadonlyArray<number> {
  return Array.from({ length: 64 }, (_, counter) => rollDrops(seed, counter, TABLE).drops.length);
}

test("different seeds roll different drops", () => {
  expect(dropCounts(1)).not.toEqual(dropCounts(2));
});
