import { EQUIPMENT_SLOTS, gearOf } from "../content/gear";
import type { ItemId } from "../content/items";
import type { CombatSkillId } from "../content/skills";
import type { Save } from "../engine/engine";
import { levelForXp } from "../progression/xp-curve";
import type { CombatStats } from "./fight-math";

// Why a piece of Gear can't be equipped: its Equip Requirement isn't met, or none is held.
export type EquipRefusal =
  | { kind: "level"; skill: CombatSkillId; level: number }
  | { kind: "none-held" };

// What the player brings to a Fight: Combat Skill Levels plus the equipped Gear's totals.
export function combatStats(save: Save): CombatStats {
  let power = 0;
  let armour = 0;

  for (const slot of EQUIPMENT_SLOTS) {
    const worn = save.equipment[slot];
    const gear = worn === undefined ? null : gearOf(worn);

    power += gear?.power ?? 0;
    armour += gear?.armour ?? 0;
  }

  return {
    melee: levelForXp(save.xp.melee),
    defence: levelForXp(save.xp.defence),
    stamina: levelForXp(save.xp.stamina),
    power,
    armour,
  };
}

// Null when this Item can be equipped now; anything that isn't Gear is never held as Gear.
export function equipRefusal(save: Save, item: ItemId): EquipRefusal | null {
  const gear = gearOf(item);

  if (gear === null || (save.items[item] ?? 0) < 1) {
    return { kind: "none-held" };
  }

  const { skill, level } = gear.requirement;

  return levelForXp(save.xp[skill]) < level ? { kind: "level", skill, level } : null;
}
