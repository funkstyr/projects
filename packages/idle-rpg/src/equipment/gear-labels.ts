import type { Gear } from "../content/gear";
import { SKILL_NAMES } from "../content/skills";
import type { GearChangeRefusal } from "../engine/equipment";

// A piece's one stat, in words: a weapon's Power or a worn piece's Armour.
export function gearStatLabel(gear: Gear): string {
  return gear.power > 0 ? `Power ${gear.power}` : `Armour ${gear.armour}`;
}

// Why Equip or Unequip is refused, in words.
export function equipRefusalLabel(refusal: GearChangeRefusal): string {
  if (refusal.kind === "level") {
    return `Needs ${SKILL_NAMES[refusal.skill]} ${refusal.level}`;
  }

  return refusal.kind === "too-strong" ? "The running Fight would be too strong" : "None held";
}
