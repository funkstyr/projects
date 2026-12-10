export type StPath =
  | { to: "overview" }
  | { to: "fleet" }
  | { to: "ship"; shipSymbol: string }
  | { to: "contracts" }
  | { to: "contract"; contractId: string }
  | { to: "trade" }
  | { to: "galaxy" }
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
    case "trade":
      return `${ROOT}/trade`;
    case "galaxy":
      return `${ROOT}/galaxy`;
    case "system":
      return `${ROOT}/systems/${encodeURIComponent(path.systemSymbol)}`;
    case "waypoint":
      return `${ROOT}/systems/${encodeURIComponent(path.systemSymbol)}/${encodeURIComponent(path.waypointSymbol)}`;
    case "agents":
      return `${ROOT}/agents`;
    case "agent":
      return `${ROOT}/agents/${encodeURIComponent(path.agentSymbol)}`;
    case "account":
      return `${ROOT}/account`;
    default: {
      const unknownPath: never = path;

      throw new Error(`unknown SpaceTraders path: ${JSON.stringify(unknownPath)}`);
    }
  }
}
