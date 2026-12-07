import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import type { Facet } from "../ui/data-table";

const TRADE_TYPE_LABELS: Readonly<Record<MarketTradeGood["type"], string>> = {
  EXPORT: "Export",
  IMPORT: "Import",
  EXCHANGE: "Exchange",
};

function tradeTypeLabel(type: string): string {
  return Object.entries(TRADE_TYPE_LABELS).find(([value]) => value === type)?.[1] ?? type;
}

// Supply and trade type chips over the market's goods.
export const MARKET_FACETS: ReadonlyArray<Facet<MarketTradeGood>> = [
  { id: "supply", label: "Supply", values: (good) => [good.supply] },
  {
    id: "type",
    label: "Trade type",
    values: (good) => [good.type],
    valueLabel: tradeTypeLabel,
  },
];

// What the goods' search box matches.
export function goodSearch(good: MarketTradeGood): ReadonlyArray<string> {
  return [good.symbol, good.supply, TRADE_TYPE_LABELS[good.type]];
}
