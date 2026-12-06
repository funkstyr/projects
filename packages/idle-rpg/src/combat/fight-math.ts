import type { Mob } from "../content/mobs";

// What the player brings to a Fight: Combat Skill Levels plus Gear totals.
export type CombatStats = {
  melee: number;
  defence: number;
  stamina: number;
  power: number;
  armour: number;
};

// One kill, as expected values (ADR 0014): how long it takes and how much Food
// it eats to heal the damage taken.
export type FightPlan = {
  killMs: number;
  foodPerKill: number;
};

// No kill takes less than one swing, however strong the player.
const MIN_KILL_MS = 1200;

// Defence and Armour soften hits against this baseline: at 40 points, half.
const MITIGATION = 40;

export function fightPlan(stats: CombatStats, mob: Mob, foodHeal: number): FightPlan {
  const damagePerSecond = (2 + stats.melee + stats.power) * mitigation(mob.defence);
  const killMs = Math.max(Math.round((mob.health / damagePerSecond) * 1000), MIN_KILL_MS);

  const takenPerSecond = mob.attack * mitigation(stats.defence + stats.armour);
  const taken = takenPerSecond * (killMs / 1000);

  return { killMs, foodPerKill: Math.ceil(taken / foodHeal) };
}

function mitigation(defence: number): number {
  return MITIGATION / (MITIGATION + defence);
}
