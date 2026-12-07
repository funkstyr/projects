import { useMemo } from "react";
import type { ReactElement } from "react";

import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";

type WaypointLinkProps = { systemSymbol: string; waypointSymbol: string };

export function WaypointLink({ systemSymbol, waypointSymbol }: WaypointLinkProps): ReactElement {
  const path = useMemo(
    (): StPath => ({ to: "waypoint", systemSymbol, waypointSymbol }),
    [systemSymbol, waypointSymbol],
  );

  return <StLink path={path}>{waypointSymbol}</StLink>;
}
