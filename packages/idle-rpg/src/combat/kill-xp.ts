import type { CombatSkillId } from "../content/skills";

// A kill's XP splits about evenly: Defence and Stamina each take a third, and the Attack
// Style's Skill takes the rest (so never less than either).
export function killXp(
  xp: number,
  style: CombatSkillId,
): ReadonlyArray<{ skill: CombatSkillId; xp: number }> {
  const share = Math.floor(xp / 3);

  return [
    { skill: style, xp: xp - 2 * share },
    { skill: "defence", xp: share },
    { skill: "stamina", xp: share },
  ];
}
