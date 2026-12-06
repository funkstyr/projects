import { expect, test } from "vitest";

import { emptySave } from "./engine";
import type { Save } from "./engine";
import { equip, equipChangeRefusal } from "./equipment";

const T0 = 1_000_000;

const holding = (items: Save["items"]): Save => ({ ...emptySave(), items });

const total = (save: Save): number =>
  Object.values(save.items).reduce((sum, count) => sum + count, 0) +
  Object.keys(save.equipment).length;

test("a first ring fills ring one, and a second fills ring two", () => {
  const one = equip(holding({ "silver-ring": 2 }), "silver-ring", T0);
  const two = equip(one, "silver-ring", T0);

  expect(one.equipment).toEqual({ "ring-one": "silver-ring" });
  expect(two.equipment).toEqual({ "ring-one": "silver-ring", "ring-two": "silver-ring" });
  expect(two.items["silver-ring"]).toBe(0);
});

test("a third ring replaces ring one and returns it to its stack, conserving every Item", () => {
  const start = holding({ "silver-ring": 2, "sterling-ring": 1 });
  const twoWorn = equip(equip(start, "silver-ring", T0), "silver-ring", T0);

  const third = equip({ ...twoWorn, xp: { ...twoWorn.xp, defence: 999_999 } }, "sterling-ring", T0);

  expect(third.equipment).toEqual({ "ring-one": "sterling-ring", "ring-two": "silver-ring" });
  expect(third.items).toMatchObject({ "silver-ring": 1, "sterling-ring": 0 });
  expect(total(third)).toBe(total(start));
});

test("a ring can go into a chosen ring slot", () => {
  const save = equip(holding({ "silver-ring": 1 }), "silver-ring", T0, "ring-two");

  expect(save.equipment).toEqual({ "ring-two": "silver-ring" });
});

test("a ring never goes into a slot that isn't a ring slot", () => {
  const save = holding({ "silver-ring": 1 });

  expect(equip(save, "silver-ring", T0, "neck")).toBe(save);
  expect(equipChangeRefusal(save, "silver-ring", "neck")).toEqual({ kind: "none-held" });
});
