import { expect, test } from "vitest";

import { FOOD_HEAL, FOOD_IDS } from "./food";
import { ITEM_IDS } from "./items";

test("every cooked Item is a Food, listed once in FOOD_IDS", () => {
  const cooked = ITEM_IDS.filter((id) => id.startsWith("cooked-"));

  expect([...FOOD_IDS].toSorted()).toEqual(cooked.toSorted());
  expect(Object.keys(FOOD_HEAL).toSorted()).toEqual(cooked.toSorted());
});

test("Food listed later heals more", () => {
  const heals = FOOD_IDS.map((id) => FOOD_HEAL[id]);

  expect(heals).toEqual(heals.toSorted((a, b) => a - b));
});
