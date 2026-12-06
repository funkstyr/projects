import type { CombatSkillId } from "../content/skills";

// Defence and Stamina each take a fifth of a kill's XP; Melee, the attack
// style, takes the rest.
export function killXp(xp: number): ReadonlyArray<{ skill: CombatSkillId; xp: number }> {
  const share = Math.floor(xp / 5);

  return [
    { skill: "melee", xp: xp - 2 * share },
    { skill: "defence", xp: share },
    { skill: "stamina", xp: share },
  ];
}
