import type { AttackStyle } from "../content/gear";
import type { Mob } from "../content/mobs";
import { finite, positive } from "../engine/postcondition";

// What the player brings to a Fight: the Attack Style with its Skill's Level (`attack`) and
// the Gear's Power in it, plus Defence, Stamina and total Armour.
export type CombatStats = {
  style: AttackStyle;
  attack: number;
  defence: number;
  stamina: number;
  power: number;
  armour: number;
};

// Every Attack Style deals damage by the same rule (no Mob resists a style), so styles
// differ only by their Skill, Gear and Ammunition.

// One kill, as expected values (ADR 0014): how long it takes, how much Food it eats
// to heal the damage taken, the Ammunition it burns, and whether that damage is more
// than full health.
export type FightPlan = {
  killMs: number;
  foodPerKill: number;
  ammoPerKill: number;
  tooStrong: boolean;
};

// No kill takes less than one swing, however strong the player.
const MIN_KILL_MS = 1200;

// Ranged and Magic burn one Ammunition per attack, one attack every 2.4 s.
const ATTACK_INTERVAL_MS = 2400;

// Defence and Armour soften hits against this baseline: at 40 points, half.
const MITIGATION = 40;

// Full health: 12 at Stamina Level 1, two more per Level.
const BASE_HEALTH = 10;
const HEALTH_PER_STAMINA = 2;

export function fightPlan(stats: CombatStats, mob: Mob, foodHeal: number): FightPlan {
  const damagePerSecond = (2 + stats.attack + stats.power) * mitigation(mob.defence);
  const killMs = Math.max(Math.round((mob.health / damagePerSecond) * 1000), MIN_KILL_MS);

  const takenPerSecond = mob.attack * mitigation(stats.defence + stats.armour);
  const taken = takenPerSecond * (killMs / 1000);

  const fullHealth = BASE_HEALTH + HEALTH_PER_STAMINA * stats.stamina;

  return {
    killMs: positive(killMs, "killMs"),
    foodPerKill: finite(Math.ceil(taken / foodHeal), "foodPerKill"),
    ammoPerKill: stats.style === "melee" ? 0 : Math.ceil(killMs / ATTACK_INTERVAL_MS),
    tooStrong: taken > fullHealth,
  };
}

function mitigation(defence: number): number {
  return MITIGATION / (MITIGATION + defence);
}
