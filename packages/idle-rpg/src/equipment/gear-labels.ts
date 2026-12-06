import type { Gear } from "../content/gear";
import { ITEM_NAMES } from "../content/items";
import { SKILL_NAMES } from "../content/skills";
import type { GearChangeRefusal } from "../engine/equipment";

// A piece's one stat, in words: a weapon's Power in its own style, or a worn piece's Armour.
export function gearStatLabel(gear: Gear): string {
  const power = gear.style === null ? undefined : gear.power[gear.style];

  return power === undefined ? `Armour ${gear.armour}` : `Power ${power}`;
}

const GEAR_CHANGE_REFUSALS: Readonly<
  Record<Exclude<GearChangeRefusal["kind"], "level" | "inputs">, string>
> = {
  "too-strong": "The running Fight would be too strong",
  "no-ammunition": "The running Fight has no Ammunition for it",
  "none-held": "None held",
};

// Why Equip or Unequip is refused, in words.
export function equipRefusalLabel(refusal: GearChangeRefusal): string {
  if (refusal.kind === "level") {
    return `Needs ${SKILL_NAMES[refusal.skill]} ${refusal.level}`;
  }

  if (refusal.kind === "inputs") {
    return `The running Fight would be short of ${ITEM_NAMES[refusal.item]}`;
  }

  return GEAR_CHANGE_REFUSALS[refusal.kind];
}
