import { useMemo } from "react";
import type { ReactElement } from "react";

import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";
import { systemOfWaypoint } from "../nav/system-of-waypoint";

// An agent's headquarters waypoint, linked to its screen.
export function HqLink({ waypointSymbol }: { waypointSymbol: string }): ReactElement {
  const path = useMemo(
    (): StPath => ({
      to: "waypoint",
      systemSymbol: systemOfWaypoint(waypointSymbol),
      waypointSymbol,
    }),
    [waypointSymbol],
  );

  return <StLink path={path}>{waypointSymbol}</StLink>;
}
