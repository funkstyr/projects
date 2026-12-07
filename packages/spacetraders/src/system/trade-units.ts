import type { MarketTradeGood, Ship } from "@projects/spacetraders-api/query";

export type TradeUnits = { buy: number; sell: number };

// One transaction moves at most the good's trade volume: Buy fills the free hold up to it, Sell
// takes the ship's stack up to it.
export function tradeUnits(ship: Ship, good: MarketTradeGood): TradeUnits {
  const held = ship.cargo.inventory.find((item) => item.symbol === good.symbol)?.units ?? 0;
  const free = ship.cargo.capacity - ship.cargo.units;

  return {
    buy: Math.max(0, Math.min(good.tradeVolume, free)),
    sell: Math.min(held, good.tradeVolume),
  };
}
