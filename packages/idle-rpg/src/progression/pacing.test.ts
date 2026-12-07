import { expect, test } from "vitest";

import { combatStats } from "../combat/combat-stats";
import { fightPlan } from "../combat/fight-math";
import { killXp } from "../combat/kill-xp";
import type { ActionId } from "../content/action";
import { ACTIONS, actionsForSkill, getAction } from "../content/catalog";
import { FOOD_HEAL } from "../content/food";
import { EQUIPMENT_SLOTS, GEAR, isGearFor } from "../content/gear";
import type { AttackStyle, Gear } from "../content/gear";
import type { ItemId } from "../content/items";
import { MOBS } from "../content/mobs";
import { COMBAT_SKILL_IDS } from "../content/skills";
import type { CombatSkillId, SkillId } from "../content/skills";
import { METALS, tierLevel } from "../content/smithing";
import { TOOLS } from "../content/tools";
import { emptySave, OFFLINE_CAP_MS } from "../engine/engine";
import type { Save } from "../engine/engine";
import { levelForXp, MAX_LEVEL, xpForLevel } from "./xp-curve";

const HOUR_MS = 3_600_000;

const GATHERING = ["mining", "fishing"] as const;

// Crafting Skills keep the gathering Skills' milestones, bar the Offline Cap one: like
// Smithing, they spend what gathering makes, so they train faster than it and can't run
// longer than its stock.
const MILESTONED = [...GATHERING, "fletching", "enchanting", "jewelcrafting"] as const;

function smithingLevelFor(item: ItemId): number {
  return (
    ACTIONS.find((action) => action.outputs.some((output) => output.item === item))
      ?.levelRequirement ?? Number.POSITIVE_INFINITY
  );
}

// The best XP per ms a gathering Skill earns at a Level, holding every Tool
// Smithing could have made by the same Level.
function bestXpPerMs(skill: SkillId, level: number): number {
  const bonus = Math.max(
    0,
    ...TOOLS.filter((tool) => tool.skill === skill && smithingLevelFor(tool.item) <= level).map(
      (tool) => tool.speedBonus,
    ),
  );

  return Math.max(
    ...actionsForSkill(skill)
      .filter((action) => action.levelRequirement <= level)
      .map((action) => action.xp / (action.intervalMs * (1 - bonus))),
  );
}

// Action time to train from Level 1 to `target` always running the best Action.
function msToReach(skill: SkillId, target: number): number {
  let ms = 0;

  for (let level = 1; level < target; level++) {
    ms += (xpForLevel(level + 1) - xpForLevel(level)) / bestXpPerMs(skill, level);
  }

  return ms;
}

test.each(MILESTONED)("%s reaches Level 2 within the first minute", (skill) => {
  expect(msToReach(skill, 2)).toBeLessThan(60_000);
});

test.each(MILESTONED)("%s reaches Level 40 within a day of play", (skill) => {
  expect(msToReach(skill, 40)).toBeLessThan(24 * HOUR_MS);
});

test.each(GATHERING)("one Offline Cap of %s from Level 1 stays short of Level 50", (skill) => {
  expect(msToReach(skill, 50)).toBeGreaterThan(OFFLINE_CAP_MS);
});

test.each(MILESTONED)("%s takes over a thousand hours to reach the max Level", (skill) => {
  expect(msToReach(skill, MAX_LEVEL)).toBeGreaterThan(1000 * HOUR_MS);
});

// The Gear a player at these Levels wears for this style: in each slot, the piece adding the
// most Power in the style plus Armour that its Equip Requirement allows, any Tier made in
// time. The main hand holds the style's own weapon.
function bestGear(style: AttackStyle, xp: Save["xp"]): Save["equipment"] {
  return Object.fromEntries(
    EQUIPMENT_SLOTS.flatMap((slot) => {
      const best = GEAR.filter(
        (gear) =>
          isGearFor(slot, gear.item) &&
          (slot !== "main-hand" || gear.style === style) &&
          levelForXp(xp[gear.requirement.skill]) >= gear.requirement.level,
      ).toSorted((a, b) => score(b, style) - score(a, style))[0];

      return best === undefined ? [] : [[slot, best.item]];
    }),
  );
}

function score(gear: Gear, style: AttackStyle): number {
  return (gear.power[style] ?? 0) + gear.armour;
}

// Fight time until the attack style// Fight time until the attack style's Skill, Defence and Stamina reach `target`, always fighting
// the Mob with the best XP per ms that isn't Too Strong, with Food (and Ammunition) to spare.
// Returns each Skill's time. Every style kills alike, so the three train at one pace.
function fightMsToReach(
  target: number,
  style: AttackStyle,
  geared = false,
): Partial<Record<CombatSkillId, number>> {
  const xp: Record<SkillId, number> = { ...emptySave().xp };

  const trained: ReadonlyArray<CombatSkillId> = [style, "defence", "stamina"];
  const reachedAt: Partial<Record<CombatSkillId, number>> = {};
  let ms = 0;

  // Gear is chosen again only when a Level changes.
  let worn: Save["equipment"] = {};
  let wornAt = "";

  while (trained.some((skill) => reachedAt[skill] === undefined)) {
    const levels = trained.map((skill) => levelForXp(xp[skill])).join();

    if (geared && levels !== wornAt) {
      worn = bestGear(style, xp);
      wornAt = levels;
    }

    const stats = geared
      ? combatStats({ ...emptySave(), xp, equipment: worn })
      : {
          style,
          attack: levelForXp(xp[style]),
          defence: levelForXp(xp.defence),
          stamina: levelForXp(xp.stamina),
          power: 0,
          armour: 0,
        };

    const fights = MOBS.map((mob) => ({
      mob,
      plan: fightPlan(stats, mob, FOOD_HEAL["cooked-shrimp"]),
    }))
      .filter(({ plan }) => !plan.tooStrong)
      .toSorted((a, b) => b.mob.xp / b.plan.killMs - a.mob.xp / a.plan.killMs);

    const best = fights[0];

    if (best === undefined) {
      throw new Error("every Mob is Too Strong");
    }

    ms += best.plan.killMs;

    for (const grant of killXp(best.mob.xp, style)) {
      xp[grant.skill] += grant.xp;

      if (reachedAt[grant.skill] === undefined && xp[grant.skill] >= xpForLevel(target)) {
        reachedAt[grant.skill] = ms;
      }
    }
  }

  return reachedAt;
}

const LEVEL_40 = {
  ...fightMsToReach(40, "magic"),
  ...fightMsToReach(40, "ranged"),
  ...fightMsToReach(40, "melee"),
};

const LEVEL_50 = {
  ...fightMsToReach(50, "magic"),
  ...fightMsToReach(50, "ranged"),
  ...fightMsToReach(50, "melee"),
};

test.each(COMBAT_SKILL_IDS)("fighting, %s reaches Level 40 in about a day", (skill) => {
  expect(LEVEL_40[skill]).toBeGreaterThan(12 * HOUR_MS);
  expect(LEVEL_40[skill]).toBeLessThan(24 * HOUR_MS);
});

test.each(COMBAT_SKILL_IDS)(
  "one Offline Cap of fighting from Level 1 leaves %s short of Level 50",
  (skill) => {
    expect(LEVEL_50[skill]).toBeGreaterThan(OFFLINE_CAP_MS);
  },
);

const GEARED_40 = {
  melee: fightMsToReach(40, "melee", true),
  ranged: fightMsToReach(40, "ranged", true),
  magic: fightMsToReach(40, "magic", true),
};

// No Offline Cap check in Gear: a week of fighting eats a week of Food, so Food stock bounds
// it, not the curve.
const GEARED_50 = {
  melee: fightMsToReach(50, "melee", true),
  ranged: fightMsToReach(50, "ranged", true),
  magic: fightMsToReach(50, "magic", true),
};

const STYLES = ["melee", "ranged", "magic"] as const;

test.each(STYLES)(
  "in its Tier's Gear, %s reaches Level 40 within a day, sooner than without",
  (style) => {
    expect(GEARED_40[style][style]).toBeLessThan(24 * HOUR_MS);
    expect(GEARED_40[style][style]).toBeLessThan(LEVEL_40[style] ?? 0);
  },
);

// Each in its own Gear, Ranged and Magic train their Skill, Defence and Stamina within 10%
// of Melee's time.
test.each([
  ["ranged", 40],
  ["magic", 40],
  ["ranged", 50],
  ["magic", 50],
] as const)("in its Tier's Gear, %s reaches Level %i at Melee's pace", (style, level) => {
  const times = level === 40 ? GEARED_40 : GEARED_50;

  const paired: ReadonlyArray<readonly [CombatSkillId, number | undefined]> = [
    [style, times.melee.melee],
    ["defence", times.melee.defence],
    ["stamina", times.melee.stamina],
  ];

  const offPace = paired.filter(([skill, melee]) => {
    const ratio = (times[style][skill] ?? 0) / (melee ?? 1);

    return ratio < 0.9 || ratio > 1.1;
  });

  expect(offPace.map(([skill]) => skill)).toEqual([]);
});

// Ammunition the best Fight in Gear burns in an hour, for a player with every Combat Skill at
// `level`: the Mob with the best XP per ms that isn't Too Strong.
function ammoBurnedPerHour(style: "ranged" | "magic", level: number): number {
  const xp: Save["xp"] = {
    ...emptySave().xp,
    [style]: xpForLevel(level),
    defence: xpForLevel(level),
    stamina: xpForLevel(level),
  };

  const stats = combatStats({ ...emptySave(), xp, equipment: bestGear(style, xp) });

  const best = MOBS.map((mob) => ({ mob, plan: fightPlan(stats, mob, FOOD_HEAL["cooked-shrimp"]) }))
    .filter(({ plan }) => !plan.tooStrong)
    .toSorted((a, b) => b.mob.xp / b.plan.killMs - a.mob.xp / a.plan.killMs)[0];

  return best === undefined ? 0 : (best.plan.ammoPerKill * HOUR_MS) / best.plan.killMs;
}

// Ammunition one crafting Action makes in an hour of running it.
function madePerHour(actionId: ActionId): number {
  const action = getAction(actionId);

  return ((action.outputs[0]?.count ?? 0) * HOUR_MS) / action.intervalMs;
}

// Checked at each Tier's first Level and its last, where its Fights burn the most.
test.each(METALS)(
  "an hour of %s Fletching or Enchanting covers an hour of the best Fight's Ammunition",
  (metal) => {
    const next = METALS[METALS.indexOf(metal) + 1];
    const levels = [tierLevel(metal), next === undefined ? MAX_LEVEL : tierLevel(next) - 1];

    const supplies = [
      { ammo: "arrows", made: madePerHour(`fletch-${metal}-arrows`), style: "ranged" },
      { ammo: "runes", made: madePerHour(`enchant-${metal}-runes`), style: "magic" },
    ] as const;

    const short = levels.flatMap((level) =>
      supplies.flatMap(({ ammo, made, style }) =>
        made < ammoBurnedPerHour(style, level) ? [`${ammo} at ${level}`] : [],
      ),
    );

    expect(short).toEqual([]);
  },
);

test("the best Fight in Gear burns over a thousand Ammunition an hour", () => {
  expect(ammoBurnedPerHour("ranged", 1)).toBeGreaterThan(1000);
  expect(ammoBurnedPerHour("magic", MAX_LEVEL)).toBeGreaterThan(1000);
});
