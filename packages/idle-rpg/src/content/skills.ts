export type SkillId =
  | "mining"
  | "smithing"
  | "fishing"
  | "cooking"
  | "woodcutting"
  | "fletching"
  | "enchanting"
  | "jewelcrafting"
  | "melee"
  | "ranged"
  | "magic"
  | "defence"
  | "stamina";

// Skills trained by fighting rather than by their own Actions.
export type CombatSkillId = "melee" | "ranged" | "magic" | "defence" | "stamina";

export const COMBAT_SKILL_IDS: ReadonlyArray<CombatSkillId> = [
  "melee",
  "ranged",
  "magic",
  "defence",
  "stamina",
];

// Skills trained by Actions of their own, each with a tab in the Skills list.
export const ACTION_SKILL_IDS: ReadonlyArray<SkillId> = [
  "mining",
  "smithing",
  "fishing",
  "cooking",
  "woodcutting",
  "fletching",
  "enchanting",
  "jewelcrafting",
];

// Every Skill the Save holds XP for.
export const SKILL_IDS: ReadonlyArray<SkillId> = [...ACTION_SKILL_IDS, ...COMBAT_SKILL_IDS];

export const SKILL_NAMES: Readonly<Record<SkillId, string>> = {
  mining: "Mining",
  smithing: "Smithing",
  fishing: "Fishing",
  cooking: "Cooking",
  woodcutting: "Woodcutting",
  fletching: "Fletching",
  enchanting: "Enchanting",
  jewelcrafting: "Jewelcrafting",
  melee: "Melee",
  ranged: "Ranged",
  magic: "Magic",
  defence: "Defence",
  stamina: "Stamina",
};
