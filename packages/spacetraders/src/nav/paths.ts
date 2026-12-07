export type StPath =
  | { to: "overview" }
  | { to: "fleet" }
  | { to: "ship"; shipSymbol: string }
  | { to: "contracts" }
  | { to: "contract"; contractId: string }
  | { to: "system"; systemSymbol: string }
  | { to: "waypoint"; systemSymbol: string; waypointSymbol: string }
  | { to: "agents" }
  | { to: "agent"; agentSymbol: string }
  | { to: "account" };

const ROOT = "/spacetraders";

export function href(path: StPath): string {
  switch (path.to) {
    case "overview":
      return ROOT;
    case "fleet":
      return `${ROOT}/fleet`;
    case "ship":
      return `${ROOT}/fleet/${encodeURIComponent(path.shipSymbol)}`;
    case "contracts":
      return `${ROOT}/contracts`;
    case "contract":
      return `${ROOT}/contracts/${encodeURIComponent(path.contractId)}`;
    case "system":
      return `${ROOT}/systems/${encodeURIComponent(path.systemSymbol)}`;
    case "waypoint":
      return `${ROOT}/systems/${encodeURIComponent(path.systemSymbol)}/${encodeURIComponent(path.waypointSymbol)}`;
    case "agents":
      return `${ROOT}/agents`;
    case "agent":
      return `${ROOT}/agents/${encodeURIComponent(path.agentSymbol)}`;
    default:
      return `${ROOT}/account`;
  }
}

// A waypoint symbol is `<sector>-<system>-<waypoint>`; the API gives an agent's HQ no system field.
export function systemOfWaypoint(waypointSymbol: string): string {
  return waypointSymbol.split("-").slice(0, 2).join("-");
}
