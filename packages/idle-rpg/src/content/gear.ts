import type { ItemId } from "./items";
import type { CombatSkillId } from "./skills";
import { METALS, tierLevel } from "./smithing";
import type { Metal } from "./smithing";

// How a Fight attacks, decided by the main-hand weapon: a sword (or an empty hand) is Melee;
// later a bow is Ranged and a staff Magic.
export type AttackStyle = "melee" | "ranged" | "magic";

export type EquipmentSlot = "main-hand" | "off-hand" | "head" | "chest" | "legs";

// Every Equipment Slot, in panel order, as a literal the arktype precompile can read (ADR 0013).
export const EQUIPMENT_SLOTS: ReadonlyArray<EquipmentSlot> = [
  "main-hand",
  "off-hand",
  "head",
  "chest",
  "legs",
];

export const SLOT_NAMES: Readonly<Record<EquipmentSlot, string>> = {
  "main-hand": "Main hand",
  "off-hand": "Off hand",
  head: "Head",
  chest: "Chest",
  legs: "Legs",
};

// What wearing it takes: the Level of a weapon's style Skill, or Defence for anything worn.
type EquipRequirement = { skill: CombatSkillId; level: number };

// An Item worn in an Equipment Slot, with fixed stats. Smithing only makes common Gear.
export type Gear = {
  item: ItemId;
  slot: EquipmentSlot;
  tier: number;
  rarity: "common";
  // The Attack Style a main-hand weapon fights with; null for anything else.
  style: AttackStyle | null;
  // Power per Attack Style: it counts only while fighting in that style.
  power: Readonly<Partial<Record<AttackStyle, number>>>;
  armour: number;
  requirement: EquipRequirement;
};

type GearPiece = "sword" | "shield" | "helmet" | "chestplate" | "legs";

// A Tier n piece has n times its bronze stats: the sword's Power, a worn piece's Armour.
const PIECES: ReadonlyArray<{ piece: GearPiece; slot: EquipmentSlot; perTier: number }> = [
  { piece: "sword", slot: "main-hand", perTier: 4 },
  { piece: "shield", slot: "off-hand", perTier: 3 },
  { piece: "helmet", slot: "head", perTier: 2 },
  { piece: "chestplate", slot: "chest", perTier: 4 },
  { piece: "legs", slot: "legs", perTier: 3 },
];

function smithedGear(metal: Metal, index: number): ReadonlyArray<Gear> {
  const tier = index + 1;
  const level = tierLevel(metal);

  return PIECES.map(({ piece, slot, perTier }) => {
    const weapon = slot === "main-hand";

    return {
      item: `${metal}-${piece}`,
      slot,
      tier,
      rarity: "common",
      style: weapon ? "melee" : null,
      power: weapon ? { melee: perTier * tier } : {},
      armour: weapon ? 0 : perTier * tier,
      requirement: { skill: weapon ? "melee" : "defence", level },
    };
  });
}

export const GEAR: ReadonlyArray<Gear> = METALS.flatMap(smithedGear);

// Keyed by string so `isGearFor` can check any string a loaded Save holds.
const GEAR_BY_ITEM: ReadonlyMap<string, Gear> = new Map(GEAR.map((gear) => [gear.item, gear]));

// The Gear an Item is, or null for anything that can't be equipped (Tools included).
export function gearOf(item: ItemId): Gear | null {
  return GEAR_BY_ITEM.get(item) ?? null;
}

// True when this string names Gear worn in this slot: checks a loaded Save's equipment.
export function isGearFor(slot: EquipmentSlot, item: string): boolean {
  return GEAR_BY_ITEM.get(item)?.slot === slot;
}
