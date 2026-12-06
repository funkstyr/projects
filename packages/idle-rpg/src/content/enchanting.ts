import type { Action } from "./action";
import { TIER_WOOD, tierActions } from "./crafting";
import type { ItemId } from "./items";
import { METALS } from "./smithing";
import type { Metal } from "./smithing";

// Magic robes: the Tier's wood, spun and woven with essences.
export type RobePiece = "hood" | "leggings" | "robe";

// Each piece unlocks at the Tier's Level + `levelOffset` from these logs and essences.
const ROBES: ReadonlyArray<{
  piece: RobePiece;
  levelOffset: number;
  logs: number;
  essences: number;
}> = [
  { piece: "hood", levelOffset: 3, logs: 2, essences: 1 },
  { piece: "leggings", levelOffset: 5, logs: 3, essences: 2 },
  { piece: "robe", levelOffset: 7, logs: 4, essences: 3 },
];

const RUNES_MADE = 15;

function enchantAll(metal: Metal): ReadonlyArray<Action> {
  const wood = TIER_WOOD[metal];
  const log: ItemId = `${wood}-log`;

  return tierActions("enchanting", metal, `${metal}-runes`, [
    {
      id: `enchant-${metal}-runes`,
      name: `Enchant ${metal} runes`,
      levelOffset: 0,
      inputs: [
        { item: "essence", count: 2 },
        { item: log, count: 1 },
      ],
      outputs: [{ item: `${metal}-runes`, count: RUNES_MADE }],
    },
    {
      id: `enchant-${wood}-staff`,
      name: `Enchant ${wood} staff`,
      levelOffset: 2,
      inputs: [
        { item: log, count: 3 },
        { item: "essence", count: 1 },
      ],
      outputs: [{ item: `${wood}-staff`, count: 1 }],
    },
    ...ROBES.map(({ piece, levelOffset, logs, essences }) => ({
      id: `enchant-${wood}-${piece}` as const,
      name: `Enchant ${wood} ${piece}`,
      levelOffset,
      inputs: [
        { item: log, count: logs },
        { item: "essence" as const, count: essences },
      ],
      outputs: [{ item: `${wood}-${piece}` as const, count: 1 }],
    })),
  ]);
}

// Grouped by Tier for the Enchanting sub-tabs. Staves and runes wait on Magic combat; the
// robes are worn Gear already.
export const ENCHANTING_ACTIONS: ReadonlyArray<Action> = METALS.flatMap(enchantAll);
