import { useId } from "react";
import type { ReactElement } from "react";

import { WaypointLink } from "../fleet/waypoint-link";
import type { PriceRow } from "../market/price-book";
import { useMarketsToVisit } from "./use-markets-to-visit";

// Why the list is empty: still loading, or nothing to visit. A failed lookup says so above.
function EmptyNote({
  pending,
  failed,
}: {
  pending: boolean;
  failed: boolean;
}): ReactElement | null {
  if (failed) {
    return null;
  }

  return (
    <p className="text-muted-foreground text-sm">
      {pending ? "Looking for markets…" : "No unvisited market trades these goods."}
    </p>
  );
}

type MarketsToVisitSectionProps = { prices: ReadonlyArray<PriceRow> };

// Below the routes: markets whose trade lists name a priced good, but whose prices no ship has
// seen yet. A visit there can add routes.
export function MarketsToVisitSection({ prices }: MarketsToVisitSectionProps): ReactElement {
  const headingId = useId();

  const { markets, pending, failed } = useMarketsToVisit(prices);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-base font-semibold">
        Markets to visit
      </h2>

      <p className="text-muted-foreground text-sm">
        They trade goods you have prices for, but no ship has seen their prices yet.
      </p>

      {failed ? (
        <p className="text-destructive text-sm">
          Could not look up every market, so some may be missing. Try again later.
        </p>
      ) : null}

      {markets.length === 0 ? (
        <EmptyNote pending={pending} failed={failed} />
      ) : (
        <ul className="flex flex-col gap-2">
          {markets.map((market) => (
            <li key={market.waypointSymbol} className="flex flex-wrap gap-x-2 text-sm">
              <WaypointLink
                systemSymbol={market.systemSymbol}
                waypointSymbol={market.waypointSymbol}
              />

              <span className="text-muted-foreground">Trades {market.goods.join(", ")}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
