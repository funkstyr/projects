import type { AttackStyle } from "./gear";
import type { ItemId } from "./items";

// What a Ranged or Magic Fight burns, one per attack: each Tier's arrows or runes.
export type AmmoId = Extract<ItemId, `${string}-arrows` | `${string}-runes`>;

// Every Ammunition, each style's weakest first, as a literal the arktype precompile can read (ADR 0013).
export const AMMO_IDS: ReadonlyArray<AmmoId> = [
  "bronze-arrows",
  "iron-arrows",
  "steel-arrows",
  "mithril-arrows",
  "adamant-arrows",
  "orichalcum-arrows",
  "starmetal-arrows",
  "bronze-runes",
  "iron-runes",
  "steel-runes",
  "mithril-runes",
  "adamant-runes",
  "orichalcum-runes",
  "starmetal-runes",
];

// The Attack Style each Ammunition is fired in.
const AMMO_STYLE: Readonly<Record<AmmoId, AttackStyle>> = {
  "bronze-arrows": "ranged",
  "iron-arrows": "ranged",
  "steel-arrows": "ranged",
  "mithril-arrows": "ranged",
  "adamant-arrows": "ranged",
  "orichalcum-arrows": "ranged",
  "starmetal-arrows": "ranged",
  "bronze-runes": "magic",
  "iron-runes": "magic",
  "steel-runes": "magic",
  "mithril-runes": "magic",
  "adamant-runes": "magic",
  "orichalcum-runes": "magic",
  "starmetal-runes": "magic",
};

export function isAmmoId(id: string): id is AmmoId {
  return Object.hasOwn(AMMO_STYLE, id);
}

// The Ammunition a style fires, weakest first; none for Melee.
export function ammunitionFor(style: AttackStyle): ReadonlyArray<AmmoId> {
  return AMMO_IDS.filter((id) => AMMO_STYLE[id] === style);
}

// True when this Ammunition is fired in this style.
export function firesIn(ammo: AmmoId, style: AttackStyle): boolean {
  return AMMO_STYLE[ammo] === style;
}
