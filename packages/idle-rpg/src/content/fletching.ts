import type { Action } from "./action";
import { TIER_WOOD, tierActions } from "./crafting";
import type { ItemId } from "./items";
import { METALS } from "./smithing";
import type { Metal } from "./smithing";

// Ranged leathers: hide stitched and studded with one of the Tier's bars.
export type LeatherPiece = "cowl" | "chaps" | "body";

// Each piece unlocks at the Tier's Level + `levelOffset` and takes `hides` hides.
const LEATHERS: ReadonlyArray<{ piece: LeatherPiece; levelOffset: number; hides: number }> = [
  { piece: "cowl", levelOffset: 3, hides: 2 },
  { piece: "chaps", levelOffset: 5, hides: 3 },
  { piece: "body", levelOffset: 7, hides: 4 },
];

const ARROWS_MADE = 15;
const BOW_LOGS = 3;

function fletchAll(metal: Metal): ReadonlyArray<Action> {
  const wood = TIER_WOOD[metal];
  const log: ItemId = `${wood}-log`;
  const bar: ItemId = `${metal}-bar`;

  return tierActions("fletching", metal, `${metal}-arrows`, [
    {
      id: `fletch-${metal}-arrows`,
      name: `Fletch ${metal} arrows`,
      levelOffset: 0,
      inputs: [
        { item: bar, count: 1 },
        { item: log, count: 2 },
      ],
      outputs: [{ item: `${metal}-arrows`, count: ARROWS_MADE }],
    },
    {
      id: `fletch-${wood}-bow`,
      name: `Fletch ${wood} bow`,
      levelOffset: 2,
      inputs: [{ item: log, count: BOW_LOGS }],
      outputs: [{ item: `${wood}-bow`, count: 1 }],
    },
    ...LEATHERS.map(({ piece, levelOffset, hides }) => ({
      id: `fletch-${metal}-studded-${piece}` as const,
      name: `Fletch ${metal}-studded ${piece}`,
      levelOffset,
      inputs: [
        { item: "hide" as const, count: hides },
        { item: bar, count: 1 },
      ],
      outputs: [{ item: `${metal}-studded-${piece}` as const, count: 1 }],
    })),
  ]);
}

// Grouped by Tier for the Fletching sub-tabs. Bows and arrows wait on Ranged combat; the
// leathers are worn Gear already.
export const FLETCHING_ACTIONS: ReadonlyArray<Action> = METALS.flatMap(fletchAll);
