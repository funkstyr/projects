import type { Action, ActionGroup, ItemStack } from "./action";

export type Metal =
  | "bronze"
  | "iron"
  | "steel"
  | "mithril"
  | "adamant"
  | "orichalcum"
  | "starmetal";

// Silver and gold are smelted but not (yet) smithed: a later crafting Skill is their sink.
export type BarMetal = Metal | "silver" | "gold";

// Anything the Smithing Skill makes from bars: Tools and combat pieces alike (not "Gear", which
// the glossary keeps for equippable combat Items).
export type SmithedPiece =
  | "axe"
  | "helmet"
  | "pickaxe"
  | "harpoon"
  | "sword"
  | "dagger"
  | "shield"
  | "shoulders"
  | "wrists"
  | "boots"
  | "legs"
  | "chestplate";

type BarRecipe = {
  level: number;
  ores: ReadonlyArray<ItemStack>;
  // An alloy of one each of several ores makes one bar per ore (copper + tin →
  // 2 bronze bars); coal is fuel, so ore + coal makes one bar.
  made: number;
  intervalMs: number;
  xp: number;
};

const one = (item: ItemStack["item"]): ItemStack => ({ item, count: 1 });
const coal = (count: number): ItemStack => ({ item: "coal", count });

const BARS: Readonly<Record<BarMetal, BarRecipe>> = {
  bronze: { level: 1, ores: [one("copper-ore"), one("tin-ore")], made: 2, intervalMs: 3000, xp: 8 },
  silver: { level: 10, ores: [one("silver-ore")], made: 1, intervalMs: 3500, xp: 14 },
  iron: { level: 15, ores: [one("iron-ore")], made: 1, intervalMs: 4000, xp: 20 },
  gold: { level: 22, ores: [one("gold-ore")], made: 1, intervalMs: 4500, xp: 28 },
  steel: { level: 30, ores: [one("iron-ore"), coal(2)], made: 1, intervalMs: 5000, xp: 36 },
  mithril: { level: 45, ores: [one("mithril-ore"), coal(4)], made: 1, intervalMs: 6000, xp: 55 },
  adamant: { level: 60, ores: [one("adamantite-ore"), coal(6)], made: 1, intervalMs: 7000, xp: 80 },
  orichalcum: {
    level: 75,
    ores: [one("orichalcum-ore"), coal(8)],
    made: 1,
    intervalMs: 8000,
    xp: 110,
  },
  starmetal: {
    level: 90,
    ores: [one("starmetal-ore"), coal(10)],
    made: 1,
    intervalMs: 9000,
    xp: 150,
  },
};

// The seven Tiers, in order: Tier 1 is bronze.
export const METALS: ReadonlyArray<Metal> = [
  "bronze",
  "iron",
  "steel",
  "mithril",
  "adamant",
  "orichalcum",
  "starmetal",
];

// A Tier's Level: its bar's Level Requirement.
export function tierLevel(metal: Metal): number {
  return barLevel(metal);
}

// The Level a bar is smelted at, silver and gold included.
export function barLevel(metal: BarMetal): number {
  return BARS[metal].level;
}

// A Tier's pace: its bar's smelting interval and XP, which every crafting Skill's
// Actions at that Tier scale from.
export type TierPace = Pick<BarRecipe, "intervalMs" | "xp">;

export function tierPace(metal: Metal): TierPace {
  const { intervalMs, xp } = BARS[metal];

  return { intervalMs, xp };
}

// Each metal's pieces unlock at its bar's Level + `levelOffset` (≤ 9, so
// starmetal still fits under Level 100) and costs `bars` of it.
type SmithedPieceRecipe = { piece: SmithedPiece; levelOffset: number; bars: number };

const PIECES: ReadonlyArray<SmithedPieceRecipe> = [
  { piece: "axe", levelOffset: 1, bars: 1 },
  { piece: "dagger", levelOffset: 2, bars: 1 },
  { piece: "wrists", levelOffset: 2, bars: 1 },
  { piece: "helmet", levelOffset: 3, bars: 2 },
  { piece: "boots", levelOffset: 4, bars: 2 },
  { piece: "shoulders", levelOffset: 4, bars: 2 },
  { piece: "pickaxe", levelOffset: 5, bars: 2 },
  { piece: "harpoon", levelOffset: 5, bars: 2 },
  { piece: "sword", levelOffset: 6, bars: 3 },
  { piece: "shield", levelOffset: 7, bars: 3 },
  { piece: "legs", levelOffset: 8, bars: 4 },
  { piece: "chestplate", levelOffset: 9, bars: 5 },
];

// Per bar spent, a piece pays 1.25× the XP of smelting it and takes 0.5 s longer.
const PIECE_XP_PER_BAR = 1.25;
const PIECE_MS_PER_BAR = 500;

const BARS_GROUP: ActionGroup = { name: "Bars", icon: "bronze-bar" };

function smelt(metal: BarMetal): Action {
  const bar = BARS[metal];

  return {
    id: `smelt-${metal}-bar`,
    skill: "smithing",
    name: `Smelt ${metal} bar`,
    intervalMs: bar.intervalMs,
    xp: bar.xp,
    levelRequirement: bar.level,
    inputs: bar.ores,
    outputs: [{ item: `${metal}-bar`, count: bar.made }],
    group: BARS_GROUP,
  };
}

function smithAll(metal: Metal): ReadonlyArray<Action> {
  const bar = BARS[metal];

  const group: ActionGroup = {
    name: metal.charAt(0).toUpperCase() + metal.slice(1),
    icon: `${metal}-bar`,
  };

  return PIECES.map(({ piece, levelOffset, bars }) => ({
    id: `smith-${metal}-${piece}`,
    skill: "smithing",
    name: `Smith ${metal} ${piece}`,
    intervalMs: bar.intervalMs + bars * PIECE_MS_PER_BAR,
    xp: Math.round(bar.xp * bars * PIECE_XP_PER_BAR),
    levelRequirement: bar.level + levelOffset,
    inputs: [{ item: `${metal}-bar`, count: bars }],
    outputs: [{ item: `${metal}-${piece}`, count: 1 }],
    group,
  }));
}

const BAR_METALS: ReadonlyArray<BarMetal> = [
  "bronze",
  "silver",
  "iron",
  "gold",
  "steel",
  "mithril",
  "adamant",
  "orichalcum",
  "starmetal",
];

// Grouped for the Smithing sub-tabs: every bar first, then each metal's pieces.
// Pickaxes, harpoons and axes are Tools (Mining, Fishing, Woodcutting); the other
// pieces wait on a later sink — combat for arms and armour — like cooked fish.
export const SMITHING_ACTIONS: ReadonlyArray<Action> = [
  ...BAR_METALS.map(smelt),
  ...METALS.flatMap(smithAll),
];
