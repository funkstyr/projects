import { useCallback } from "react";
import type { ReactElement } from "react";

import { Button } from "@projects/core-ui/button";
import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { useMarketHandlers } from "./market-handlers";
import type { Trade } from "./market-handlers";
import { tradeUnits } from "./trade-units";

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
  const { ship, busy, onBuy, onSell, errorFor } = useMarketHandlers();

  if (ship === undefined) {
    return null;
  }

  const units = tradeUnits(ship, good);
  const error = errorFor(good.symbol);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-1">
        <TradeButton verb="Buy" good={good} units={units.buy} disabled={busy} onTrade={onBuy} />

        <TradeButton verb="Sell" good={good} units={units.sell} disabled={busy} onTrade={onSell} />
      </div>

      {error === undefined ? null : (
        <p role="alert" className="text-destructive max-w-48 text-xs whitespace-normal">
          {error}
        </p>
      )}
    </div>
  );
}
