import type { Ship, TradeSymbol } from "@projects/spacetraders-api/query";

import type { RefineProduct } from "./ship-capabilities";

// The good each refined product is made from. The API names the products but not their inputs
// or how many units a refine consumes (ShipRefineData, ShipModule), so this follows the trade
// goods' names; the server's message says when the hold is short.
export const REFINE_INPUTS = {
  IRON: "IRON_ORE",
  COPPER: "COPPER_ORE",
  SILVER: "SILVER_ORE",
  GOLD: "GOLD_ORE",
  ALUMINUM: "ALUMINUM_ORE",
  PLATINUM: "PLATINUM_ORE",
  URANITE: "URANITE_ORE",
  MERITIUM: "MERITIUM_ORE",
  FUEL: "HYDROCARBON",
} as const satisfies Record<RefineProduct, TradeSymbol>;

export type HeldInput = { symbol: TradeSymbol; units: number };

// How much of `product`'s input the ship's hold has.
export function heldInput(ship: Ship, product: RefineProduct): HeldInput {
  const symbol = REFINE_INPUTS[product];

  const units = ship.cargo.inventory.find((item) => item.symbol === symbol)?.units ?? 0;

  return { symbol, units };
}
