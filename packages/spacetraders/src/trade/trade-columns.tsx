import type { ReactElement } from "react";

import type { Ship } from "@projects/spacetraders-api/query";

import { WaypointLink } from "../fleet/waypoint-link";
import type { PriceRow } from "../market/price-book";
import { formatAge } from "../time/format-age";
import { columnHelper } from "../ui/table-features";
import type { StColumn } from "../ui/table-features";
import { SendShip } from "./send-ship";
import { routeSeenAt } from "./trade-filters";
import type { TradeRoute } from "./trade-routes";

const helper = columnHelper<TradeRoute>();

const credits = (value: number) => value.toLocaleString("en-US");

const TRIP_KINDS = { navigate: "In system", jump: "Needs a jump", warp: "Needs a warp" } as const;

// How the ship gets from the buy market to the sell market, and the fuel it'd burn (an estimate,
// once the coordinates have loaded).
function tripText(travel: TradeRoute["travel"]): string {
  if (travel === undefined) {
    return "";
  }

  const kind = TRIP_KINDS[travel.kind];

  return travel.fuel === undefined ? kind : `${kind} · ~${credits(travel.fuel)} fuel`;
}

type MarketCellProps = { row: PriceRow; price: number; now: number };

// A route's market: its link, then the price paid or got there and how old it is.
function MarketCell({ row, price, now }: MarketCellProps): ReactElement {
  return (
    <span className="flex flex-col">
      <WaypointLink systemSymbol={row.systemSymbol} waypointSymbol={row.waypointSymbol} />

      <span className="text-muted-foreground text-xs">
        {credits(price)} · {formatAge(row.seenAt, now)}
      </span>
    </span>
  );
}

// The routes' columns; ages are as of `now`, and Send ship sends `ship` (none without a ship).
export function routeColumns(now: number, ship: Ship | undefined): Array<StColumn<TradeRoute>> {
  return [
    helper.accessor("good", { header: "Good" }),
    helper.accessor((route) => route.buy.waypointSymbol, {
      id: "buy",
      header: "Buy at",
      cell: ({ row }) => (
        <MarketCell row={row.original.buy} price={row.original.buy.purchasePrice} now={now} />
      ),
    }),
    helper.accessor((route) => route.sell.waypointSymbol, {
      id: "sell",
      header: "Sell at",
      cell: ({ row }) => (
        <MarketCell row={row.original.sell} price={row.original.sell.sellPrice} now={now} />
      ),
    }),
    helper.accessor((route) => tripText(route.travel), {
      id: "trip",
      header: "Trip",
      enableSorting: false,
    }),
    helper.accessor("profitPerUnit", {
      header: "Profit / unit",
      cell: ({ row }) => credits(row.original.profitPerUnit),
    }),
    helper.accessor("units", { header: "Units" }),
    helper.accessor("profit", {
      header: "Trip profit",
      cell: ({ row }) => credits(row.original.profit),
    }),
    helper.accessor(routeSeenAt, {
      id: "seen",
      header: "Prices seen",
      cell: ({ row }) => formatAge(routeSeenAt(row.original), now),
    }),
    helper.display({
      id: "send",
      header: "Send",
      cell: ({ row }) =>
        ship === undefined ? null : (
          <SendShip ship={ship} market={row.original.buy.waypointSymbol} />
        ),
    }),
  ];
}
