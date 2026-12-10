import type { ShipNavFlightMode } from "@projects/spacetraders-api/query";

import { travelDistance, travelFuel } from "../fleet/travel-estimate";
import type { PriceRow } from "../market/price-book";
import type { MeasureTravel, RouteTravel } from "./trade-routes";

type Point = { x: number; y: number };

// What a route's travel is measured from: the systems known this reset, the coordinates loaded
// so far (systems and waypoints, by symbol), and the flight mode the ship would fly in.
export type TravelPlaces = {
  known: ReadonlySet<string>;
  systems: ReadonlyMap<string, Point>;
  waypoints: ReadonlyMap<string, Point>;
  mode: ShipNavFlightMode;
};

function withFuel(
  kind: RouteTravel["kind"],
  from: Point | undefined,
  to: Point | undefined,
  mode: ShipNavFlightMode,
): RouteTravel {
  return from === undefined || to === undefined
    ? { kind }
    : { kind, fuel: travelFuel(travelDistance(from, to), mode) };
}

// Within a system a route navigates; to another known system it warps (gate connections aren't
// kept, so no route is called a jump yet); to or from a system not known it isn't measured.
export function measureTravel({ known, systems, waypoints, mode }: TravelPlaces): MeasureTravel {
  return (buy: PriceRow, sell: PriceRow) => {
    if (buy.systemSymbol === sell.systemSymbol) {
      return withFuel(
        "navigate",
        waypoints.get(buy.waypointSymbol),
        waypoints.get(sell.waypointSymbol),
        mode,
      );
    }

    if (!known.has(buy.systemSymbol) || !known.has(sell.systemSymbol)) {
      return null;
    }

    return withFuel("warp", systems.get(buy.systemSymbol), systems.get(sell.systemSymbol), mode);
  };
}
