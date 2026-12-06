import { expect, test } from "vitest";

import { fightPlan } from "../combat/fight-math";
import { killXp } from "../combat/kill-xp";
import { ACTIONS, actionsForSkill } from "../content/catalog";
import { FOOD_HEAL } from "../content/food";
import type { ItemId } from "../content/items";
import { MOBS } from "../content/mobs";
import { COMBAT_SKILL_IDS } from "../content/skills";
import type { CombatSkillId, SkillId } from "../content/skills";
import { TOOLS } from "../content/tools";
import { OFFLINE_CAP_MS } from "../engine/engine";
import { levelForXp, MAX_LEVEL, xpForLevel } from "./xp-curve";

const HOUR_MS = 3_600_000;

const GATHERING = ["mining", "fishing"] as const;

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

test.each(GATHERING)("%s reaches Level 2 within the first minute", (skill) => {
  expect(msToReach(skill, 2)).toBeLessThan(60_000);
});

test.each(GATHERING)("%s reaches Level 40 within a day of play", (skill) => {
  expect(msToReach(skill, 40)).toBeLessThan(24 * HOUR_MS);
});

test.each(GATHERING)("one Offline Cap of %s from Level 1 stays short of Level 50", (skill) => {
  expect(msToReach(skill, 50)).toBeGreaterThan(OFFLINE_CAP_MS);
});

test.each(GATHERING)("%s takes over a thousand hours to reach the max Level", (skill) => {
  expect(msToReach(skill, MAX_LEVEL)).toBeGreaterThan(1000 * HOUR_MS);
});

// Fight time until every Combat Skill reaches `target`, always fighting the Mob with the
// best XP per ms that isn't Too Strong, with Food to spare. Returns each Skill's time.
function fightMsToReach(target: number): Record<CombatSkillId, number> {
  const xp: Record<CombatSkillId, number> = { melee: 0, defence: 0, stamina: 0 };
  const reachedAt: Partial<Record<CombatSkillId, number>> = {};
  let ms = 0;

  while (COMBAT_SKILL_IDS.some((skill) => reachedAt[skill] === undefined)) {
    const stats = {
      style: "melee" as const,
      attack: levelForXp(xp.melee),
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

    for (const grant of killXp(best.mob.xp)) {
      xp[grant.skill] += grant.xp;

      if (reachedAt[grant.skill] === undefined && xp[grant.skill] >= xpForLevel(target)) {
        reachedAt[grant.skill] = ms;
      }
    }
  }

  return {
    melee: reachedAt.melee ?? ms,
    defence: reachedAt.defence ?? ms,
    stamina: reachedAt.stamina ?? ms,
  };
}

const LEVEL_40 = fightMsToReach(40);

const LEVEL_50 = fightMsToReach(50);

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
