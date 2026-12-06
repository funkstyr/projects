import type { Action, ActionGroup, ItemStack } from "./action";
import type { SkillId } from "./skills";
import { tierLevel, tierPace } from "./smithing";
import type { Metal } from "./smithing";

// The wood each Tier's bows, staves and robes are made from: the log Woodcutting reaches at
// the Tier's Level.
export type TierWood = "oak" | "maple" | "yew" | "redwood" | "ebony" | "ironbark" | "starwood";

export const TIER_WOOD: Readonly<Record<Metal, TierWood>> = {
  bronze: "oak",
  iron: "maple",
  steel: "yew",
  mithril: "redwood",
  adamant: "ebony",
  orichalcum: "ironbark",
  starmetal: "starwood",
};

// Per Item spent, a crafting Action pays 0.75× the XP of smelting the Tier's bar, and takes
// 0.5 s longer than smelting it.
const XP_PER_INPUT = 0.75;
const MS_PER_INPUT = 500;

const count = (inputs: ReadonlyArray<ItemStack>): number =>
  inputs.reduce((total, input) => total + input.count, 0);

type Recipe = Pick<Action, "id" | "name" | "inputs" | "outputs"> & { levelOffset: number };

// A crafting Skill's Actions at one Tier: each unlocks at the Tier's Level + its offset, is
// paced by what it spends, and sits in the Tier's recipe tab (drawn with `icon`).
export function tierActions(
  skill: SkillId,
  metal: Metal,
  icon: ActionGroup["icon"],
  recipes: ReadonlyArray<Recipe>,
): ReadonlyArray<Action> {
  const pace = tierPace(metal);
  const group: ActionGroup = { name: metal.charAt(0).toUpperCase() + metal.slice(1), icon };

  return recipes.map(({ levelOffset, ...recipe }) => ({
    ...recipe,
    skill,
    levelRequirement: tierLevel(metal) + levelOffset,
    intervalMs: pace.intervalMs + count(recipe.inputs) * MS_PER_INPUT,
    xp: Math.round(pace.xp * count(recipe.inputs) * XP_PER_INPUT),
    group,
  }));
}
