import { expect, test } from "vitest";

import { actionsForSkill, getAction } from "./catalog";
import { gearOf } from "./gear";
import { mobsIn } from "./mobs";

const JEWELCRAFTING = actionsForSkill("jewelcrafting");

test("Jewelcrafting cuts gems, then makes a ring, an amulet and a charm at each of the seven Tiers", () => {
  const made = JEWELCRAFTING.flatMap((action) => action.outputs.map((output) => output.item));

  expect(JEWELCRAFTING).toHaveLength(22);
  expect(made.filter((item) => item.endsWith("-ring"))).toHaveLength(7);
  expect(made.filter((item) => item.endsWith("-amulet"))).toHaveLength(7);
  expect(made.filter((item) => item.endsWith("-charm"))).toHaveLength(7);
});

test("cutting a gem is Jewelcrafting's Level 1 Action", () => {
  const cut = getAction("cut-gem");

  expect(cut.levelRequirement).toBe(1);
  expect(cut.inputs).toEqual([{ item: "gem", count: 1 }]);
  expect(cut.outputs).toEqual([{ item: "cut-gem", count: 1 }]);
});

// Silver bars smelt at Level 10, so the first jewellery waits for them.
test("silver jewellery is set in silver bars, unlocking once they can be smelted", () => {
  const ring = getAction("craft-silver-ring");

  expect(ring.levelRequirement).toBe(10);
  expect(ring.inputs).toEqual([
    { item: "silver-bar", count: 1 },
    { item: "cut-gem", count: 2 },
  ]);
  expect(getAction("craft-sterling-amulet").inputs[0]).toEqual({ item: "silver-bar", count: 2 });
  expect(getAction("craft-gold-charm").inputs[0]).toEqual({ item: "gold-bar", count: 1 });
});

test("every bronze Mob drops gems, the stronger ones more often", () => {
  const chances = mobsIn("bronze").map(
    (mob) => mob.dropTable.find((entry) => entry.item === "gem")?.chance ?? 0,
  );

  expect(chances.every((chance) => chance > 0)).toBe(true);
  expect(chances).toEqual(chances.toSorted((a, b) => a - b));
});

test("jewellery is Gear whose Power counts in every style, needing its Tier's Defence", () => {
  expect(gearOf("sterling-amulet")).toEqual({
    item: "sterling-amulet",
    slot: "neck",
    tier: 2,
    rarity: "common",
    style: null,
    power: { melee: 4, ranged: 4, magic: 4 },
    armour: 0,
    requirement: { skill: "defence", level: 15 },
  });
  expect(gearOf("silver-ring")).toMatchObject({ slot: "ring", power: { melee: 1 } });
  expect(gearOf("star-gold-charm")).toMatchObject({ slot: "trinket", tier: 7 });
});
