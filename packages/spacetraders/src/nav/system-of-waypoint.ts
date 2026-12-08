// A waypoint symbol is `<sector>-<system>-<waypoint>`; the API gives an agent's HQ no system field.
// Its own module (not paths.ts) so the price book's schema chunk doesn't carry `href` (ADR 0013).
export function systemOfWaypoint(waypointSymbol: string): string {
  return waypointSymbol.split("-").slice(0, 2).join("-");
}
