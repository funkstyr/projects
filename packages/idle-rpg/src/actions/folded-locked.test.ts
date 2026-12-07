import { expect, test } from "vitest";

import type { StartRefusal } from "../engine/engine";
import { foldedLocked } from "./folded-locked";

const LOCKED: StartRefusal = { kind: "level", level: 10 };
const SHORT: StartRefusal = { kind: "inputs", item: "tin-ore" };

test("the first locked Action shows in full and every later one folds", () => {
  expect(foldedLocked([null, LOCKED, LOCKED, LOCKED])).toEqual([false, false, true, true]);
});

test("an Action short of inputs never folds, even after a locked one", () => {
  expect(foldedLocked([LOCKED, SHORT, LOCKED])).toEqual([false, false, true]);
});

test("a list with nothing locked folds nothing", () => {
  expect(foldedLocked([null, SHORT])).toEqual([false, false]);
});
