import { expect, test } from "vitest";

import { MOB_IDS, MOBS } from "./mobs";

test("every Mob is listed once in MOB_IDS, in the same order", () => {
  expect(MOB_IDS).toEqual(MOBS.map((mob) => mob.id));
});
