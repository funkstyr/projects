import type { Action } from "./action";
import { tierActions } from "./crafting";
import type { ItemId } from "./items";
import { barLevel, METALS, tierLevel } from "./smithing";
import type { Metal } from "./smithing";

// Each Tier's jewellery is named for its setting: silver for the first two Tiers, then ever
// finer gold. The bar it is set in is a silver or gold bar, the first sink for both.
export type JewelSetting =
  | "silver"
  | "sterling"
  | "gold"
  | "rose-gold"
  | "white-gold"
  | "red-gold"
  | "star-gold";

export const TIER_SETTING: Readonly<Record<Metal, JewelSetting>> = {
  bronze: "silver",
  iron: "sterling",
  steel: "gold",
  mithril: "rose-gold",
  adamant: "white-gold",
  orichalcum: "red-gold",
  starmetal: "star-gold",
};

// Ring (either ring slot), amulet (neck) and charm (trinket).
export type JewelPiece = "ring" | "amulet" | "charm";

// Each piece unlocks `levelOffset` above the Tier's Level, or above its bar's Level when that
// is later (silver bars smelt at 10), from these bars and cut gems.
const JEWELS: ReadonlyArray<{
  piece: JewelPiece;
  levelOffset: number;
  bars: number;
  gems: number;
}> = [
  { piece: "ring", levelOffset: 0, bars: 1, gems: 2 },
  { piece: "amulet", levelOffset: 3, bars: 2, gems: 2 },
  { piece: "charm", levelOffset: 5, bars: 1, gems: 3 },
];

function settingMetal(metal: Metal): "silver" | "gold" {
  return metal === "bronze" || metal === "iron" ? "silver" : "gold";
}

function craftAll(metal: Metal): ReadonlyArray<Action> {
  const setting = TIER_SETTING[metal];
  const precious = settingMetal(metal);
  const bar: ItemId = `${precious}-bar`;

  // How far the bar's Level lifts this Tier's jewellery above the Tier's own Level.
  const lift = Math.max(barLevel(precious) - tierLevel(metal), 0);

  // Gems are cut in the first Tier's tab, at Level 1: Jewelcrafting's first Action.
  const cutting =
    metal === "bronze"
      ? [
          {
            id: "cut-gem" as const,
            name: "Cut gem",
            levelOffset: 0,
            inputs: [{ item: "gem" as const, count: 1 }],
            outputs: [{ item: "cut-gem" as const, count: 1 }],
          },
        ]
      : [];

  const icon: ItemId = `${setting}-ring`;

  return tierActions("jewelcrafting", metal, icon, [
    ...cutting,
    ...JEWELS.map(({ piece, levelOffset, bars, gems }) => ({
      id: `craft-${setting}-${piece}` as const,
      name: `Craft ${setting.replace("-", " ")} ${piece}`,
      levelOffset: lift + levelOffset,
      inputs: [
        { item: bar, count: bars },
        { item: "cut-gem" as const, count: gems },
      ],
      outputs: [{ item: `${setting}-${piece}` as const, count: 1 }],
    })),
  ]);
}

// Grouped by Tier for the Jewelcrafting sub-tabs.
export const JEWELCRAFTING_ACTIONS: ReadonlyArray<Action> = METALS.flatMap(craftAll);
