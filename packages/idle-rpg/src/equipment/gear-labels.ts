import type { Gear } from "../content/gear";
import { SKILL_NAMES } from "../content/skills";
import type { GearChangeRefusal } from "../engine/equipment";

// A piece's one stat, in words: a weapon's Power in its own style, or a worn piece's Armour.
export function gearStatLabel(gear: Gear): string {
  const power = gear.style === null ? undefined : gear.power[gear.style];

  return power === undefined ? `Armour ${gear.armour}` : `Power ${power}`;
}

// Why Equip or Unequip is refused, in words.
export function equipRefusalLabel(refusal: GearChangeRefusal): string {
  if (refusal.kind === "level") {
    return `Needs ${SKILL_NAMES[refusal.skill]} ${refusal.level}`;
  }

  return refusal.kind === "too-strong" ? "The running Fight would be too strong" : "None held";
}
