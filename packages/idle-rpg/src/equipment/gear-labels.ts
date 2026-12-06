import type { EquipRefusal } from "../combat/combat-stats";
import type { Gear } from "../content/gear";
import { SKILL_NAMES } from "../content/skills";

// A piece's one stat, in words: a weapon's Power or a worn piece's Armour.
export function gearStatLabel(gear: Gear): string {
  return gear.power > 0 ? `Power ${gear.power}` : `Armour ${gear.armour}`;
}

// Why Equip is refused, in words.
export function equipRefusalLabel(refusal: EquipRefusal): string {
  return refusal.kind === "level"
    ? `Needs ${SKILL_NAMES[refusal.skill]} ${refusal.level}`
    : "None held";
}
