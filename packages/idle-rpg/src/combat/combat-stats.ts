import { EQUIPMENT_SLOTS, gearOf } from "../content/gear";
import type { AttackStyle, Gear } from "../content/gear";
import type { ItemId } from "../content/items";
import type { CombatSkillId } from "../content/skills";
import type { Save } from "../engine/engine";
import { levelForXp } from "../progression/xp-curve";
import type { CombatStats } from "./fight-math";

// Why a piece of Gear can't be equipped: its Equip Requirement isn't met, or none is held.
export type EquipRefusal =
  | { kind: "level"; skill: CombatSkillId; level: number }
  | { kind: "none-held" };

// The Attack Style the main-hand weapon fights with; an empty hand fights with Melee.
export function attackStyle(equipment: Save["equipment"]): AttackStyle {
  const weapon = equipment["main-hand"];

  return (weapon === undefined ? null : gearOf(weapon)?.style) ?? "melee";
}

// Worn Gear's Power in one Attack Style, and its Armour, which counts in every style.
export function wornTotals(
  worn: ReadonlyArray<Gear>,
  style: AttackStyle,
): { power: number; armour: number } {
  return worn.reduce(
    (totals, gear) => ({
      power: totals.power + (gear.power[style] ?? 0),
      armour: totals.armour + gear.armour,
    }),
    { power: 0, armour: 0 },
  );
}

// What the player brings to a Fight: the style's Skill Level, Defence and Stamina, plus the
// equipped Gear's totals.
export function combatStats(save: Save): CombatStats {
  const style = attackStyle(save.equipment);

  const worn = EQUIPMENT_SLOTS.flatMap((slot) => {
    const item = save.equipment[slot];
    const gear = item === undefined ? null : gearOf(item);

    return gear === null ? [] : [gear];
  });

  return {
    style,
    attack: styleLevel(save, style),
    defence: levelForXp(save.xp.defence),
    stamina: levelForXp(save.xp.stamina),
    ...wornTotals(worn, style),
  };
}

// The Level of a style's Combat Skill. Magic has no Skill yet (#342), and nothing fights
// with it until it does.
function styleLevel(save: Save, style: AttackStyle): number {
  return style === "magic" ? 1 : levelForXp(save.xp[styleSkill(style)]);
}

// The Combat Skill a style trains. Magic trains Melee until its own Skill ships (#342); no
// Gear fights with Magic before then.
export function styleSkill(style: AttackStyle): CombatSkillId {
  return style === "ranged" ? "ranged" : "melee";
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
