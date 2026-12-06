import { expect, test } from "vitest";

import { activeActionName } from "./active-action-name";

test("a running Action is called by its name", () => {
  expect(activeActionName({ actionId: "mine-copper-ore", startedAt: 0, lastSettledAt: 0 })).toBe(
    "Mine copper ore",
  );
});

test("a running Fight is called Fight and its Mob", () => {
  expect(
    activeActionName({ mob: "field-rat", food: "cooked-shrimp", startedAt: 0, lastSettledAt: 0 }),
  ).toBe("Fight Field rat");
});
