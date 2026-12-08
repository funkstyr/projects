import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import { getMarketOptions, getMyAgentOptions } from "@projects/spacetraders-api/query";
import type { MarketTradeGood, Ship } from "@projects/spacetraders-api/query";

import { allShipsQuery } from "../fleet/all-ships-query";
import { PricesSeen } from "../market/prices-seen";
import { useRecordMarket } from "../market/use-record-market";
import { myQuery } from "../session/reset";
import { DataTable } from "../ui/data-table";
import { publicQuery } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";
import { MarketActions } from "./market-actions";
import { MARKET_FACETS, goodSearch } from "./market-filters";
import { MarketHandlersContext } from "./market-handlers";
import { SpreadChart } from "./spread-chart";
import { useMarketTrade } from "./use-market-trade";

const helper = columnHelper<MarketTradeGood>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Good" }),
  helper.accessor("supply", { header: "Supply" }),
  helper.accessor("purchasePrice", { header: "Purchase price" }),
  helper.accessor("sellPrice", { header: "Sell price" }),
  helper.accessor("tradeVolume", { header: "Volume" }),
  helper.display({
    id: "actions",
    header: "Trade",
    cell: ({ row }) => <MarketActions good={row.original} />,
  }),
];

const NO_GOODS: ReadonlyArray<MarketTradeGood> = [];

type MarketPanelProps = { systemSymbol: string; waypointSymbol: string };

// Goods with prices (shown while one of your ships is here), Buy/Sell with a ship docked here,
// your credits, and the price spread per good.
export function MarketPanel({ systemSymbol, waypointSymbol }: MarketPanelProps): ReactElement {
  const market = useQuery(
    publicQuery(getMarketOptions({ path: { systemSymbol, waypointSymbol } })),
  );

  useRecordMarket(market.data?.data, market.dataUpdatedAt);

  const agent = useQuery(myQuery(getMyAgentOptions()));

  const ships = useQuery(allShipsQuery()).data;

  const docked = useMemo(
    () =>
      (ships ?? []).filter(
        (ship) => ship.nav.status === "DOCKED" && ship.nav.waypointSymbol === waypointSymbol,
      ),
    [ships, waypointSymbol],
  );

  const [picked, setPicked] = useState<string | null>(null);

  const ship = docked.find((candidate) => candidate.symbol === picked) ?? docked[0];

  const handlers = useMarketTrade(systemSymbol, waypointSymbol, ship);

  const goods = market.data?.data.tradeGoods ?? NO_GOODS;
  const credits = agent.data?.data.credits;

  return (
    <section aria-label="Market" className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">Market</h2>

      <p className="text-xs">
        Credits: <span>{credits === undefined ? "..." : credits.toLocaleString("en-US")}</span>
      </p>

      {docked.length === 0 ? (
        <p className="text-muted-foreground text-xs">Dock a ship here to trade.</p>
      ) : (
        <ShipPicker ships={docked} value={ship?.symbol ?? null} onChange={setPicked} />
      )}

      {market.data !== undefined && market.data.data.tradeGoods === undefined ? (
        <PricesSeen waypointSymbol={waypointSymbol} />
      ) : null}

      {market.isError ? (
        <p role="alert" className="text-destructive text-xs">
          Could not load the market.
        </p>
      ) : null}

      <MarketHandlersContext value={handlers}>
        <DataTable
          data={goods}
          columns={COLUMNS}
          emptyText="Prices show while one of your ships is here"
          name="goods"
          urlKey="goods"
          search={goodSearch}
          facets={MARKET_FACETS}
        />
      </MarketHandlersContext>

      {goods.length > 0 ? <SpreadChart goods={goods} /> : null}
    </section>
  );
}

type ShipPickerProps = {
  ships: ReadonlyArray<Ship>;
  value: string | null;
  onChange: (shipSymbol: string | null) => void;
};

function ShipPicker({ ships, value, onChange }: ShipPickerProps): ReactElement {
  const items = useMemo(
    () => ships.map((ship) => ({ value: ship.symbol, label: ship.symbol })),
    [ships],
  );

  return (
    <div className="w-56">
      <Select items={items} value={value} onValueChange={onChange}>
        <SelectTrigger aria-label="Trading ship">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
