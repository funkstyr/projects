import type { Action, ActionGroup, ItemStack } from "./action";
import type { ItemId } from "./items";
import { METALS, tierLevel, tierPace } from "./smithing";
import type { Metal } from "./smithing";

// The wood each Tier's bow and arrow shafts are cut from: the log Woodcutting reaches at the
// Tier's Level.
export type BowWood = "oak" | "maple" | "yew" | "redwood" | "ebony" | "ironbark" | "starwood";

const TIER_WOOD: Readonly<Record<Metal, BowWood>> = {
  bronze: "oak",
  iron: "maple",
  steel: "yew",
  mithril: "redwood",
  adamant: "ebony",
  orichalcum: "ironbark",
  starmetal: "starwood",
};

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
const BOW_LEVEL_OFFSET = 2;

// Per Item spent, an Action pays 0.75× the XP of smelting the Tier's bar, and takes 0.5 s
// longer than smelting it.
const XP_PER_INPUT = 0.75;
const MS_PER_INPUT = 500;

const count = (inputs: ReadonlyArray<ItemStack>): number =>
  inputs.reduce((total, input) => total + input.count, 0);

function fletchAll(metal: Metal): ReadonlyArray<Action> {
  const wood = TIER_WOOD[metal];
  const level = tierLevel(metal);
  const pace = tierPace(metal);
  const log: ItemId = `${wood}-log`;
  const bar: ItemId = `${metal}-bar`;

  const group: ActionGroup = {
    name: metal.charAt(0).toUpperCase() + metal.slice(1),
    icon: `${metal}-arrows`,
  };

  const fletch = (
    action: Pick<Action, "id" | "name" | "levelRequirement" | "inputs" | "outputs">,
  ): Action => ({
    ...action,
    skill: "fletching",
    intervalMs: pace.intervalMs + count(action.inputs) * MS_PER_INPUT,
    xp: Math.round(pace.xp * count(action.inputs) * XP_PER_INPUT),
    group,
  });

  return [
    fletch({
      id: `fletch-${metal}-arrows`,
      name: `Fletch ${metal} arrows`,
      levelRequirement: level,
      inputs: [
        { item: bar, count: 1 },
        { item: log, count: 2 },
      ],
      outputs: [{ item: `${metal}-arrows`, count: ARROWS_MADE }],
    }),
    fletch({
      id: `fletch-${wood}-bow`,
      name: `Fletch ${wood} bow`,
      levelRequirement: level + BOW_LEVEL_OFFSET,
      inputs: [{ item: log, count: BOW_LOGS }],
      outputs: [{ item: `${wood}-bow`, count: 1 }],
    }),
    ...LEATHERS.map(({ piece, levelOffset, hides }) =>
      fletch({
        id: `fletch-${metal}-studded-${piece}`,
        name: `Fletch ${metal}-studded ${piece}`,
        levelRequirement: level + levelOffset,
        inputs: [
          { item: "hide", count: hides },
          { item: bar, count: 1 },
        ],
        outputs: [{ item: `${metal}-studded-${piece}`, count: 1 }],
      }),
    ),
  ];
}

// Grouped by Tier for the Fletching sub-tabs. Bows and arrows wait on Ranged combat; the
// leathers are worn Gear already.
export const FLETCHING_ACTIONS: ReadonlyArray<Action> = METALS.flatMap(fletchAll);
