import { createContext, use, useCallback } from "react";
import type { Context, ReactElement } from "react";

import { Button } from "@projects/core-ui/button";
import type { MarketTradeGood, Ship } from "@projects/spacetraders-api/query";

export type Trade = { good: MarketTradeGood; units: number };

type MarketHandlers = {
  // The docked ship trading here, if any.
  ship: Ship | undefined;
  busy: boolean;
  onBuy: (trade: Trade) => void;
  onSell: (trade: Trade) => void;
};

// The goods table's cells are defined once, outside render; the trading ship reaches them here.
export const MarketHandlersContext: Context<MarketHandlers> = createContext<MarketHandlers>({
  ship: undefined,
  busy: true,
  onBuy: () => undefined,
  onSell: () => undefined,
});

type TradeUnits = { buy: number; sell: number };

// One transaction moves at most the good's trade volume: Buy fills the free hold up to it, Sell
// takes the ship's stack up to it.
function tradeUnits(ship: Ship, good: MarketTradeGood): TradeUnits {
  const held = ship.cargo.inventory.find((item) => item.symbol === good.symbol)?.units ?? 0;
  const free = ship.cargo.capacity - ship.cargo.units;

  return {
    buy: Math.max(0, Math.min(good.tradeVolume, free)),
    sell: Math.min(held, good.tradeVolume),
  };
}

type TradeButtonProps = {
  verb: "Buy" | "Sell";
  good: MarketTradeGood;
  units: number;
  disabled: boolean;
  onTrade: (trade: Trade) => void;
};

function TradeButton({ verb, good, units, disabled, onTrade }: TradeButtonProps): ReactElement {
  const click = useCallback(() => onTrade({ good, units }), [good, onTrade, units]);

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled || units === 0}
      onClick={click}
    >
      {units === 0 ? `${verb} ${good.symbol}` : `${verb} ${units} ${good.symbol}`}
    </Button>
  );
}

export function MarketActions({ good }: { good: MarketTradeGood }): ReactElement | null {
  const { ship, busy, onBuy, onSell } = use(MarketHandlersContext);

  if (ship === undefined) {
    return null;
  }

  const units = tradeUnits(ship, good);

  return (
    <div className="flex gap-1">
      <TradeButton verb="Buy" good={good} units={units.buy} disabled={busy} onTrade={onBuy} />

      <TradeButton verb="Sell" good={good} units={units.sell} disabled={busy} onTrade={onSell} />
    </div>
  );
}
