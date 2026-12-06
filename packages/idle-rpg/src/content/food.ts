import type { ItemId } from "./items";

// Cooked fish a Fight can eat.
export type FoodId = Extract<ItemId, `cooked-${string}`>;

// Health one piece of Food restores. Better fish heal more.
export const FOOD_HEAL: Readonly<Record<FoodId, number>> = {
  "cooked-shrimp": 8,
  "cooked-sardine": 12,
  "cooked-trout": 16,
  "cooked-pike": 20,
  "cooked-salmon": 26,
  "cooked-tuna": 32,
  "cooked-lobster": 40,
  "cooked-swordfish": 50,
  "cooked-shark": 64,
  "cooked-anglerfish": 80,
};

// Every Food, weakest first, as a literal the arktype precompile can read (ADR 0013).
export const FOOD_IDS: ReadonlyArray<FoodId> = [
  "cooked-shrimp",
  "cooked-sardine",
  "cooked-trout",
  "cooked-pike",
  "cooked-salmon",
  "cooked-tuna",
  "cooked-lobster",
  "cooked-swordfish",
  "cooked-shark",
  "cooked-anglerfish",
];

export function isFoodId(id: string): id is FoodId {
  return Object.hasOwn(FOOD_HEAL, id);
}
