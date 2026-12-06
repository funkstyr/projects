import { TIER_WOOD } from "./crafting";
import type { RobePiece } from "./enchanting";
import type { LeatherPiece } from "./fletching";
import type { ItemId } from "./items";
import { TIER_SETTING } from "./jewelcrafting";
import type { JewelPiece } from "./jewelcrafting";
import type { CombatSkillId } from "./skills";
import { METALS, tierLevel } from "./smithing";
import type { Metal, SmithedPiece } from "./smithing";

// How a Fight attacks, decided by the main-hand weapon: a sword (or an empty hand) is Melee,
// a bow Ranged and a staff Magic.
export type AttackStyle = "melee" | "ranged" | "magic";

export type EquipmentSlot =
  | "main-hand"
  | "off-hand"
  | "head"
  | "shoulders"
  | "chest"
  | "wrists"
  | "legs"
  | "boots"
  | "neck"
  | "ring-one"
  | "ring-two"
  | "trinket";

// Every Equipment Slot, in panel order, as a literal the arktype precompile can read (ADR 0013).
// Neck, rings and trinket stay empty until Jewelcrafting makes something to wear there.
export const EQUIPMENT_SLOTS: ReadonlyArray<EquipmentSlot> = [
  "main-hand",
  "off-hand",
  "head",
  "shoulders",
  "chest",
  "wrists",
  "legs",
  "boots",
  "neck",
  "ring-one",
  "ring-two",
  "trinket",
];

// Where a piece of Gear is worn: one Equipment Slot, except a ring, which fits either ring slot.
export type GearSlot = Exclude<EquipmentSlot, "ring-one" | "ring-two"> | "ring";

const RING_SLOTS: ReadonlyArray<EquipmentSlot> = ["ring-one", "ring-two"];

// The Equipment Slots a piece worn in this Gear slot can go into, in the order it fills them.
export function slotsFor(slot: GearSlot): ReadonlyArray<EquipmentSlot> {
  return slot === "ring" ? RING_SLOTS : [slot];
}

export const SLOT_NAMES: Readonly<Record<EquipmentSlot, string>> = {
  "main-hand": "Main hand",
  "off-hand": "Off hand",
  head: "Head",
  shoulders: "Shoulders",
  chest: "Chest",
  wrists: "Wrists",
  legs: "Legs",
  boots: "Boots",
  neck: "Neck",
  "ring-one": "Ring one",
  "ring-two": "Ring two",
  trinket: "Trinket",
};

// What wearing it takes: the Level of a weapon's style Skill, or Defence for anything worn.
type EquipRequirement = { skill: CombatSkillId; level: number };

// An Item worn in an Equipment Slot, with fixed stats. Smithing only makes common Gear.
export type Gear = {
  item: ItemId;
  slot: GearSlot;
  tier: number;
  rarity: "common";
  // The Attack Style a main-hand weapon fights with; null for anything else.
  style: AttackStyle | null;
  // Power per Attack Style: it counts only while fighting in that style.
  power: Readonly<Partial<Record<AttackStyle, number>>>;
  armour: number;
  requirement: EquipRequirement;
};

type GearPiece = Exclude<SmithedPiece, "axe" | "pickaxe" | "harpoon">;

// A Tier n piece has n times its bronze stats. A sword's or dagger's are Melee Power (the sword
// sets the style; a dagger in the off hand adds to it), anything else's Armour.
const PIECES: ReadonlyArray<{
  piece: GearPiece;
  slot: GearSlot;
  perTier: number;
  melee?: true;
}> = [
  { piece: "sword", slot: "main-hand", perTier: 4, melee: true },
  { piece: "dagger", slot: "off-hand", perTier: 2, melee: true },
  { piece: "shield", slot: "off-hand", perTier: 3 },
  { piece: "helmet", slot: "head", perTier: 2 },
  { piece: "shoulders", slot: "shoulders", perTier: 2 },
  { piece: "chestplate", slot: "chest", perTier: 4 },
  { piece: "wrists", slot: "wrists", perTier: 1 },
  { piece: "legs", slot: "legs", perTier: 3 },
  { piece: "boots", slot: "boots", perTier: 2 },
];

function smithedGear(metal: Metal, index: number): ReadonlyArray<Gear> {
  const tier = index + 1;
  const level = tierLevel(metal);

  return PIECES.map(({ piece, slot, perTier, melee = false }) => ({
    item: `${metal}-${piece}`,
    slot,
    tier,
    rarity: "common",
    style: slot === "main-hand" ? "melee" : null,
    power: melee ? { melee: perTier * tier } : {},
    armour: melee ? 0 : perTier * tier,
    requirement: { skill: melee ? "melee" : "defence", level },
  }));
}

// A ranged or magic weapon: a fletched bow or an enchanted staff, cut from the Tier's wood and
// as strong in its style as the Tier's sword is in Melee.
const WEAPON_POWER_PER_TIER = 4;

function woodWeapon(kind: "bow" | "staff", style: "ranged" | "magic") {
  return (metal: Metal, index: number): Gear => {
    const tier = index + 1;

    return {
      item: `${TIER_WOOD[metal]}-${kind}`,
      slot: "main-hand",
      tier,
      rarity: "common",
      style,
      power: { [style]: WEAPON_POWER_PER_TIER * tier },
      armour: 0,
      requirement: { skill: style, level: tierLevel(metal) },
    };
  };
}

// Fletched leathers: lighter than plate, with Power for Ranged. Tier n has n times these.
const LEATHERS: ReadonlyArray<{
  piece: LeatherPiece;
  slot: GearSlot;
  armour: number;
  ranged: number;
}> = [
  { piece: "cowl", slot: "head", armour: 1, ranged: 1 },
  { piece: "chaps", slot: "legs", armour: 2, ranged: 1 },
  { piece: "body", slot: "chest", armour: 3, ranged: 2 },
];

function leatherGear(metal: Metal, index: number): ReadonlyArray<Gear> {
  const tier = index + 1;

  return LEATHERS.map(({ piece, slot, armour, ranged }) => ({
    item: `${metal}-studded-${piece}`,
    slot,
    tier,
    rarity: "common",
    style: null,
    power: { ranged: ranged * tier },
    armour: armour * tier,
    requirement: { skill: "defence", level: tierLevel(metal) },
  }));
}

// Enchanted robes: lighter still, with Power for Magic. Tier n has n times these.
const ROBES: ReadonlyArray<{
  piece: RobePiece;
  slot: GearSlot;
  armour: number;
  magic: number;
}> = [
  { piece: "hood", slot: "head", armour: 1, magic: 1 },
  { piece: "leggings", slot: "legs", armour: 1, magic: 2 },
  { piece: "robe", slot: "chest", armour: 2, magic: 2 },
];

function robeGear(metal: Metal, index: number): ReadonlyArray<Gear> {
  const tier = index + 1;

  return ROBES.map(({ piece, slot, armour, magic }) => ({
    item: `${TIER_WOOD[metal]}-${piece}`,
    slot,
    tier,
    rarity: "common",
    style: null,
    power: { magic: magic * tier },
    armour: armour * tier,
    requirement: { skill: "defence", level: tierLevel(metal) },
  }));
}

// Jewellery: Power that counts in every Attack Style. Tier n has n times these.
const JEWELLERY: ReadonlyArray<{ piece: JewelPiece; slot: GearSlot; power: number }> = [
  { piece: "ring", slot: "ring", power: 1 },
  { piece: "amulet", slot: "neck", power: 2 },
  { piece: "charm", slot: "trinket", power: 1 },
];

function jewelleryGear(metal: Metal, index: number): ReadonlyArray<Gear> {
  const tier = index + 1;

  return JEWELLERY.map(({ piece, slot, power }) => ({
    item: `${TIER_SETTING[metal]}-${piece}`,
    slot,
    tier,
    rarity: "common",
    style: null,
    power: { melee: power * tier, ranged: power * tier, magic: power * tier },
    armour: 0,
    requirement: { skill: "defence", level: tierLevel(metal) },
  }));
}

export const GEAR: ReadonlyArray<Gear> = [
  ...METALS.flatMap(smithedGear),
  ...METALS.map(woodWeapon("bow", "ranged")),
  ...METALS.map(woodWeapon("staff", "magic")),
  ...METALS.flatMap(leatherGear),
  ...METALS.flatMap(robeGear),
  ...METALS.flatMap(jewelleryGear),
];

// Keyed by string so `isGearFor` can check any string a loaded Save holds.
const GEAR_BY_ITEM: ReadonlyMap<string, Gear> = new Map(GEAR.map((gear) => [gear.item, gear]));

// The Gear an Item is, or null for anything that can't be equipped (Tools included).
export function gearOf(item: ItemId): Gear | null {
  return GEAR_BY_ITEM.get(item) ?? null;
}

// True when this string names Gear worn in this slot: checks a loaded Save's equipment.
export function isGearFor(slot: EquipmentSlot, item: string): boolean {
  const gear = GEAR_BY_ITEM.get(item);

  return gear !== undefined && slotsFor(gear.slot).includes(slot);
}
