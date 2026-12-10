import type { Facet } from "../ui/table-columns";
import type { TradeRoute } from "./trade-routes";

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

// A route's trip as the Trip facet calls it: "This system only" keeps to short trips.
const TRIP_LABELS = new Map([
  ["navigate", "This system only"],
  ["jump", "Needs a jump"],
  ["warp", "Needs a warp"],
]);

const AGE_LABELS = new Map([
  ["hour", "Under an hour"],
  ["day", "Under a day"],
  ["older", "Older"],
]);

// The older of a route's two prices: a route is only as fresh as its stalest price.
export function routeSeenAt(route: TradeRoute): string {
  return route.buy.seenAt < route.sell.seenAt ? route.buy.seenAt : route.sell.seenAt;
}

function ageBucket(seenAt: string, now: number): string {
  const ms = now - Date.parse(seenAt);

  if (ms < HOUR_MS) {
    return "hour";
  }

  return ms < DAY_MS ? "day" : "older";
}

// System (either end), good, the trip (within the system, or by jump or warp), and how old the route's prices are, as of `now`.
export function tradeFacets(now: number): ReadonlyArray<Facet<TradeRoute>> {
  return [
    {
      id: "system",
      label: "System",
      values: (route) => [...new Set([route.buy.systemSymbol, route.sell.systemSymbol])],
    },
    { id: "good", label: "Good", values: (route) => [route.good] },
    {
      id: "trip",
      label: "Trip",
      values: (route) => (route.travel === undefined ? [] : [route.travel.kind]),
      valueLabel: (value) => TRIP_LABELS.get(value) ?? value,
    },
    {
      id: "age",
      label: "Prices seen",
      values: (route) => [ageBucket(routeSeenAt(route), now)],
      valueLabel: (value) => AGE_LABELS.get(value) ?? value,
    },
  ];
}

// What the routes' search box matches.
export function tradeSearch(route: TradeRoute): ReadonlyArray<string> {
  return [route.good, route.buy.waypointSymbol, route.sell.waypointSymbol];
}
