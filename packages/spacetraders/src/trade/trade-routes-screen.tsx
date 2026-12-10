import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useQuery } from "@tanstack/react-query";

import type { Ship } from "@projects/spacetraders-api/query";

import { allShipsQuery } from "../fleet/all-ships-query";
import { freeCargo } from "../fleet/free-cargo";
import { defaultPriceBook, pricesUnder } from "../market/price-book";
import type { PriceRow } from "../market/price-book";
import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";
import { activeAgent, defaultSessionStore } from "../session/session-store";
import { useNow } from "../time/use-now";
import { DataTable } from "../ui/data-table";
import { MarketsToVisitSection } from "./markets-to-visit-section";
import { RouteShipPicker } from "./route-ship-picker";
import { routeColumns } from "./trade-columns";
import { tradeFacets, tradeSearch } from "./trade-filters";
import { rankRoutes } from "./trade-routes";
import { useMeasureTravel } from "./use-measure-travel";

const FLEET: StPath = { to: "fleet" };

const NO_SHIPS: ReadonlyArray<Ship> = [];

const NO_PRICES: ReadonlyArray<PriceRow> = [];

// The ship with the most free cargo: the default for a full hold's figures.
function roomiest(ships: ReadonlyArray<Ship>): Ship | undefined {
  return ships.toSorted((a, b) => freeCargo(b) - freeCargo(a))[0];
}

// Buy-here / sell-there routes from the prices your ships have seen, best trip first.
export function TradeRoutesScreen(): ReactElement {
  const book = defaultPriceBook();

  const { data: saved } = useLiveQuery(() => book.prices, [book]);

  const ships = useQuery(allShipsQuery()).data ?? NO_SHIPS;

  const [picked, setPicked] = useState<string | null>(null);

  const now = useNow();

  const resetDate = activeAgent(defaultSessionStore())?.resetDate;

  const prices = useMemo(
    () =>
      resetDate === undefined || saved === undefined ? NO_PRICES : pricesUnder(saved, resetDate),
    [saved, resetDate],
  );

  const ship = ships.find((candidate) => candidate.symbol === picked) ?? roomiest(ships);
  const cargo = ship === undefined ? 0 : freeCargo(ship);

  const measure = useMeasureTravel(prices, resetDate, ship?.nav.flightMode ?? "CRUISE");

  const routes = useMemo(() => rankRoutes(prices, cargo, measure), [prices, cargo, measure]);

  const columns = useMemo(() => routeColumns(now, ship), [now, ship]);

  const facets = useMemo(() => tradeFacets(now), [now]);

  if (prices.length === 0) {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-xl font-semibold">Trade routes</h1>

        <p className="text-muted-foreground text-sm">
          No market prices yet. A market&apos;s prices are saved each time one of your ships is
          there: dock or orbit at markets, then come back here.{" "}
          <StLink path={FLEET}>Go to your fleet</StLink>
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Trade routes</h1>

      <p className="text-muted-foreground text-sm">
        From the prices your ships have seen. Trip profit is one full hold, at most one trade volume
        at each market.
      </p>

      {ships.length === 0 ? null : (
        <RouteShipPicker ships={ships} value={ship?.symbol ?? null} onChange={setPicked} />
      )}

      <DataTable
        data={routes}
        columns={columns}
        emptyText="No profitable routes in the saved prices"
        name="routes"
        urlKey="routes"
        search={tradeSearch}
        facets={facets}
      />

      <MarketsToVisitSection prices={prices} />
    </section>
  );
}
